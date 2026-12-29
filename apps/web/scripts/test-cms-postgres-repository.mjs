import assert from "node:assert/strict";
import test from "node:test";
import { PostgresCmsRepository } from "../lib/cms/postgres-repository.mjs";

const now = new Date("2026-12-23T12:00:00.000Z");
const doc = (overrides = {}) => ({
  id: "page-home", type: "page", slug: "home", status: "draft", version: 1,
  translations: { en: { title: "Home", summary: "Summary", body: "Body" } },
  updatedAt: now.toISOString(), updatedBy: "editor-1", ...overrides
});
const audit = (overrides = {}) => ({
  actorId: "editor-1", action: "created", resourceType: "content", resourceId: "page-home",
  previousVersion: 0, nextVersion: 1, requestId: "request-0001", ...overrides
});
const context = (overrides = {}) => ({ actorId: "editor-1", requestId: "request-0001", expectedVersion: null, ...overrides });

class FakePgPool {
  statements = [];
  idempotency = null;
  document = null;
  orderDocuments = ["project-a", "project-b"];
  orderedIds = [];
  failDocumentInsertAt = Infinity;
  documentInsertCount = 0;
  failAudit = false;
  constructor() {}
  async query(sql, values = []) {
    this.statements.push({ sql, values });
    if (sql.includes("SELECT document FROM qamariya_cms_documents") && sql.includes("WHERE id = $1")) {
      return { rows: this.document ? [{ document: this.document }] : [], rowCount: this.document ? 1 : 0 };
    }
    if (sql.includes("SELECT d.document FROM qamariya_cms_documents")) {
      return { rows: this.document ? [{ document: this.document }] : [], rowCount: this.document ? 1 : 0 };
    }
    if (sql.includes("SELECT document FROM qamariya_cms_documents")) {
      return { rows: this.document ? [{ document: this.document }] : [], rowCount: this.document ? 1 : 0 };
    }
    if (sql.includes("count(*)::int")) return { rows: [{ total: 1 }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  }
  async connect() {
    const snapshot = () => ({ document: structuredClone(this.document), idempotency: structuredClone(this.idempotency), documentInsertCount: this.documentInsertCount, orderedIds: [...this.orderedIds] });
    let before;
    return {
      query: async (sql, values = []) => {
        this.statements.push({ sql, values });
        if (sql === "BEGIN") { before = snapshot(); return { rows: [], rowCount: null }; }
        if (sql === "COMMIT") return { rows: [], rowCount: null };
        if (sql === "ROLLBACK") {
          if (before) {
            this.document = before.document; this.idempotency = before.idempotency;
            this.documentInsertCount = before.documentInsertCount; this.orderedIds = [...before.orderedIds];
          }
          return { rows: [], rowCount: null };
        }
        if (sql.includes("INSERT INTO qamariya_cms_idempotency")) {
          if (!this.idempotency) this.idempotency = { actor: values[0], operation: values[1], request: values[2], fingerprint: values[3], result: null };
          return { rows: [], rowCount: 1 };
        }
        if (sql.includes("SELECT id FROM qamariya_cms_documents")) return { rows: this.orderDocuments.map(id => ({ id })), rowCount: this.orderDocuments.length };
        if (sql.includes("DELETE FROM qamariya_cms_content_order")) { this.orderedIds = []; return { rows: [], rowCount: 1 }; }
        if (sql.includes("INSERT INTO qamariya_cms_content_order")) { this.orderedIds.push(values[0]); return { rows: [], rowCount: 1 }; }
        if (sql.includes("SELECT payload_fingerprint, result")) {
          if (!this.idempotency) return { rows: [], rowCount: 0 };
          return { rows: [{ payload_fingerprint: this.idempotency.fingerprint, result: this.idempotency.result }], rowCount: 1 };
        }
        if (sql.includes("UPDATE qamariya_cms_idempotency")) {
          this.idempotency.result = JSON.parse(values[3]);
          return { rows: [], rowCount: 1 };
        }
        if (sql.includes("SELECT document FROM qamariya_cms_documents")) {
          return { rows: this.document ? [{ document: this.document }] : [], rowCount: this.document ? 1 : 0 };
        }
        if (sql.includes("INSERT INTO qamariya_cms_documents")) {
          this.documentInsertCount++;
          if (this.documentInsertCount === this.failDocumentInsertAt) {
            const error = new Error("unique violation"); error.code = "23505"; error.constraint = "qamariya_cms_documents_type_slug_unique"; throw error;
          }
          this.document = JSON.parse(values[4]);
          return { rows: [], rowCount: 1 };
        }
        if (sql.includes("UPDATE qamariya_cms_documents")) {
          this.document = JSON.parse(values[5]);
          return { rows: [], rowCount: 1 };
        }
        if (sql.includes("INSERT INTO qamariya_cms_audit") && this.failAudit) throw new Error("audit write failed");
        return { rows: [], rowCount: 1 };
      },
      release: () => { this.released = true; }
    };
  }
}
function createRepository(pool) {
  let id = 0;
  return new PostgresCmsRepository(pool, { idFactory: () => "generated-" + (++id), now: () => now });
}

test("requires a transaction-capable PostgreSQL pool", () => {
  assert.throws(() => new PostgresCmsRepository({ query: async () => ({ rows: [] }) }), /connect/);
});

test("validates list filters and uses parameterized SQL with stable pagination", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  const page = await repo.list({ type: "page", status: "draft", locale: "en", search: "home", limit: 10, cursor: "20" });
  assert.equal(page.total, 1);
  assert.equal(pool.statements.length, 2);
  assert.ok(pool.statements.every(item => !item.sql.includes("home")));
  assert.deepEqual(pool.statements[0].values, ["page", "draft", "en", "%home%", 10, 20]);
  assert.match(pool.statements[0].sql, /ORDER BY d\.content_type ASC, COALESCE\(ordering\.position/);
  await assert.rejects(() => repo.list({ type: "unknown" }), /Unsupported CMS content type/);
});

test("creates document, first version, audit event and idempotency result in one transaction", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  const saved = await repo.createWithAudit(doc(), context(), audit());
  assert.equal(saved.version, 1);
  assert.equal(pool.document.id, "page-home");
  const sql = pool.statements.map(item => item.sql);
  assert.equal(sql[0], "BEGIN");
  assert.ok(sql.some(value => value.includes("INSERT INTO qamariya_cms_versions")));
  assert.ok(sql.some(value => value.includes("INSERT INTO qamariya_cms_content_order")));
  assert.ok(sql.some(value => value.includes("INSERT INTO qamariya_cms_audit")));
  assert.ok(sql.some(value => value.includes("UPDATE qamariya_cms_idempotency")));
  assert.equal(sql.at(-1), "COMMIT");
  assert.equal(pool.released, true);
});

test("replays identical idempotent writes and rejects request ID reuse with a changed payload", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  const first = await repo.createWithAudit(doc(), context(), audit());
  const before = pool.statements.length;
  const replay = await repo.createWithAudit(doc(), context(), audit());
  assert.deepEqual(replay, JSON.parse(JSON.stringify(first)));
  assert.equal(pool.statements.slice(before).some(item => item.sql.includes("INSERT INTO qamariya_cms_documents")), false);
  await assert.rejects(
    () => repo.createWithAudit(doc({ slug: "changed" }), context(), audit()),
    error => error.code === "CMS_IDEMPOTENCY_CONFLICT"
  );
});

test("rolls back a document write if its audit record cannot be committed", async () => {
  const pool = new FakePgPool();
  pool.failAudit = true;
  const repo = createRepository(pool);
  await assert.rejects(() => repo.createWithAudit(doc(), context(), audit()), /audit write failed/);
  assert.equal(pool.document, null);
  assert.equal(pool.idempotency, null);
  assert.ok(pool.statements.some(item => item.sql === "ROLLBACK"));
  assert.equal(pool.released, true);
});

test("bulk creation rolls back all earlier inserts when a later row violates uniqueness", async () => {
  const pool = new FakePgPool();
  pool.failDocumentInsertAt = 2;
  const repo = createRepository(pool);
  const docs = [doc(), doc({ id: "page-about", slug: "about" })];
  const audits = [audit(), audit({ resourceId: "page-about" })];
  await assert.rejects(() => repo.createManyWithAudit(docs, context(), audits), error => error.code === "CMS_VALIDATION_FAILED");
  assert.equal(pool.document, null);
  assert.ok(pool.statements.some(item => item.sql === "ROLLBACK"));
});

test("uses row locks and optimistic version checks before recording an update", async () => {
  const pool = new FakePgPool();
  pool.document = doc({ updatedAt: now.toISOString() });
  const repo = createRepository(pool);
  const updated = await repo.updateWithAudit("page-home", { status: "review" },
    context({ requestId: "request-0002", expectedVersion: 1 }),
    audit({ requestId: "request-0002", action: "submitted_for_review", previousVersion: 1, nextVersion: 2 }));
  assert.equal(updated.version, 2);
  assert.equal(updated.status, "review");
  assert.ok(pool.statements.some(item => item.sql.includes("FOR UPDATE")));
  assert.ok(pool.statements.some(item => item.sql.includes("WHERE id = $1 AND version = $10")));
  assert.ok(pool.statements.some(item => item.sql.includes("INSERT INTO qamariya_cms_audit")));
});

test("rejects stale updates and leaves the persisted document unchanged", async () => {
  const pool = new FakePgPool();
  pool.document = doc({ version: 3 });
  const repo = createRepository(pool);
  await assert.rejects(
    () => repo.update("page-home", { status: "review" }, context({ expectedVersion: 2 })),
    error => error.code === "CMS_VERSION_CONFLICT" && error.actualVersion === 3
  );
  assert.equal(pool.document.version, 3);
  assert.ok(pool.statements.some(item => item.sql === "ROLLBACK"));
});

test("normalizes unique slug errors and releases transaction clients", async () => {
  const pool = new FakePgPool();
  pool.failDocumentInsertAt = 1;
  const repo = createRepository(pool);
  await assert.rejects(
    () => repo.createWithAudit(doc(), context(), audit()),
    error => error.code === "CMS_VALIDATION_FAILED" && error.issues[0].path === "slug"
  );
  assert.equal(pool.released, true);
});


test("replays an identical versioned update without duplicating version or audit writes", async () => {
  const pool = new FakePgPool();
  pool.document = doc({ version: 1 });
  const repo = createRepository(pool);
  const writeContext = context({ requestId: "request-0002", expectedVersion: 1 });
  const event = audit({ requestId: "request-0002", action: "submitted_for_review", previousVersion: 1, nextVersion: 2 });
  const first = await repo.updateWithAudit("page-home", { status: "review" }, writeContext, event);
  const before = pool.statements.length;
  const replay = await repo.updateWithAudit("page-home", { status: "review" }, writeContext, event);
  assert.deepEqual(replay, JSON.parse(JSON.stringify(first)));
  const retryStatements = pool.statements.slice(before).map(item => item.sql);
  assert.equal(retryStatements.some(sql => sql.includes("UPDATE qamariya_cms_documents")), false);
  assert.equal(retryStatements.some(sql => sql.includes("INSERT INTO qamariya_cms_versions")), false);
  assert.equal(retryStatements.some(sql => sql.includes("INSERT INTO qamariya_cms_audit")), false);
});

test("rejects a reused update request ID with a changed payload before writing", async () => {
  const pool = new FakePgPool();
  pool.document = doc({ version: 1 });
  const repo = createRepository(pool);
  const writeContext = context({ requestId: "request-0003", expectedVersion: 1 });
  const event = audit({ requestId: "request-0003", action: "submitted_for_review", previousVersion: 1, nextVersion: 2 });
  await repo.updateWithAudit("page-home", { status: "review" }, writeContext, event);
  const before = pool.document;
  await assert.rejects(
    () => repo.updateWithAudit("page-home", { status: "archived" }, writeContext, event),
    error => error.code === "CMS_IDEMPOTENCY_CONFLICT"
  );
  assert.deepEqual(pool.document, before);
});

test("rolls back a versioned document update when its audit write fails", async () => {
  const pool = new FakePgPool();
  pool.document = doc({ version: 1 });
  pool.failAudit = true;
  const repo = createRepository(pool);
  const writeContext = context({ requestId: "request-0004", expectedVersion: 1 });
  const event = audit({ requestId: "request-0004", action: "submitted_for_review", previousVersion: 1, nextVersion: 2 });
  await assert.rejects(() => repo.updateWithAudit("page-home", { status: "review" }, writeContext, event), /audit write failed/);
  assert.equal(pool.document.version, 1);
  assert.equal(pool.document.status, "draft");
  assert.equal(pool.idempotency, null);
  assert.ok(pool.statements.some(item => item.sql === "ROLLBACK"));
});

test("rejects audit events with unsupported actions or mismatched write metadata before opening a transaction", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  const created = audit();
  await assert.rejects(
    () => repo.createWithAudit(doc(), context(), { ...created, action: "deleted" }),
    /audit event does not match/
  );
  await assert.rejects(
    () => repo.createWithAudit(doc(), context(), { ...created, metadata: { nested: { secret: true } } }),
    /audit event does not match/
  );
  await assert.rejects(
    () => repo.createWithAudit(doc(), context(), { ...created, metadata: { "bad key": "value" } }),
    /audit event does not match/
  );
  await assert.rejects(
    () => repo.createWithAudit(doc(), context(), { ...created, metadata: { value: Number.POSITIVE_INFINITY } }),
    /audit event does not match/
  );
  assert.equal(pool.statements.length, 0);
});
test("rejects audit metadata outside the bounded scalar contract", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  const metadata = Object.fromEntries(Array.from({ length: 21 }, (_, index) => ["field" + index, true]));
  await assert.rejects(() => repo.createWithAudit(doc(), context(), audit({ metadata })), /audit event does not match/);
  await assert.rejects(() => repo.createWithAudit(doc(), context(), audit({ metadata: { note: "x".repeat(501) } })), /audit event does not match/);
  assert.equal(pool.statements.length, 0);
});
test("requires audit version boundaries to match each persisted version increment", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  await assert.rejects(
    () => repo.createWithAudit(doc(), context(), audit({ nextVersion: 2 })),
    /audit event does not match/
  );
  assert.equal(pool.statements.length, 0);
});

test("rejects duplicate IDs, duplicate normalized type-slugs and malformed bulk identities before transaction", async () => {
  const cases = [
    [ [doc(), doc({ slug: "about" })], "id" ],
    [ [doc(), doc({ id: "page-other", slug: "home" })], "slug" ],
    [ [doc(), doc({ id: "page-other", slug: "HOME" })], "slug" ],
    [ [doc(), doc({ id: "page-other", type: "unknown", slug: "about" })], "identity" ]
  ];
  for (const [documents, expected] of cases) {
    const pool = new FakePgPool();
    const repo = createRepository(pool);
    await assert.rejects(() => repo.createManyWithAudit(
      documents,
      context(),
      documents.map(item => audit({ resourceId: item.id }))
    ), error => expected === "identity"
      ? error instanceof TypeError && /malformed document identity/.test(error.message)
      : error.code === "CMS_VALIDATION_FAILED" && error.issues[0].path === expected);
    assert.equal(pool.statements.length, 0, "invalid batches must fail before BEGIN");
  }
});

test("replays an identical bulk import without creating duplicate documents or audit records", async () => {
  const pool = new FakePgPool();
  const repo = createRepository(pool);
  const documents = [doc(), doc({ id: "page-about", slug: "about" })];
  const audits = documents.map(item => audit({ resourceId: item.id }));
  const first = await repo.createManyWithAudit(documents, context(), audits);
  const before = pool.statements.length;
  const replay = await repo.createManyWithAudit(documents, context(), audits);
  assert.deepEqual(replay, JSON.parse(JSON.stringify(first)));
  const retry = pool.statements.slice(before).map(item => item.sql);
  assert.equal(retry.some(sql => sql.includes("INSERT INTO qamariya_cms_documents")), false);
  assert.equal(retry.some(sql => sql.includes("INSERT INTO qamariya_cms_audit")), false);
});


test("reorders a complete collection atomically without mutating content versions", async () => {
  const pool = new FakePgPool();
  pool.orderDocuments = ["project-a", "project-b", "project-c"];
  const repo = createRepository(pool);
  const ordered = ["project-c", "project-a", "project-b"];
  const result = await repo.reorder("project", ordered, context({ requestId: "request-order-01" }));
  assert.deepEqual(result, { type: "project", ids: ordered });
  assert.deepEqual(pool.orderedIds, ordered);
  const sql = pool.statements.map(item => item.sql);
  assert.ok(sql.some(value => value.includes("pg_advisory_xact_lock")));
  assert.ok(sql.some(value => value.includes("INSERT INTO qamariya_cms_ordering_audit")));
  assert.equal(sql.some(value => value.includes("UPDATE qamariya_cms_documents")), false);
  assert.equal(sql.some(value => value.includes("INSERT INTO qamariya_cms_versions")), false);
  const before = pool.statements.length;
  assert.deepEqual(await repo.reorder("project", ordered, context({ requestId: "request-order-01" })), result);
  assert.equal(pool.statements.slice(before).some(item => item.sql.includes("INSERT INTO qamariya_cms_ordering_audit")), false);
});

test("rejects partial, duplicate and unsupported CMS collection orders", async () => {
  const pool = new FakePgPool();
  pool.orderDocuments = ["project-a", "project-b"];
  const repo = createRepository(pool);
  await assert.rejects(() => repo.reorder("project", ["project-a"], context({ requestId: "request-order-02" })), error => error.code === "CMS_VERSION_CONFLICT");
  await assert.rejects(() => repo.reorder("project", ["project-a", "project-a"], context({ requestId: "request-order-03" })), /unique, complete list/);
  await assert.rejects(() => repo.reorder("experience", ["project-a"], context({ requestId: "request-order-04" })), /Only projects and articles/);
});
