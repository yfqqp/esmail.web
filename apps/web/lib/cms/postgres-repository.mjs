import { createHash, randomUUID } from "node:crypto";
import { CmsConflictError } from "./repository-errors.mjs";

const TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const STATUSES = new Set(["draft", "review", "published", "archived"]);
const LOCALES = new Set(["ar", "en", "ru"]);

function jsonValue(value) {
  if (typeof value === "string") return JSON.parse(value);
  return value;
}
function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  }
  return value;
}
function fingerprint(value) {
  return createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
}
function assertContext(context, expectedVersion = undefined) {
  if (!context || typeof context.actorId !== "string" || !context.actorId.trim() || context.actorId.length > 256 ||
      typeof context.requestId !== "string" || !/^[a-zA-Z0-9._:-]{8,128}$/.test(context.requestId)) {
    throw new TypeError("A valid CMS write context is required.");
  }
  if (expectedVersion !== undefined && context.expectedVersion !== expectedVersion) {
    throw new TypeError("CMS write context expectedVersion does not match the operation.");
  }
}
const AUDIT_ACTIONS = new Set(["created", "updated", "submitted_for_review", "published", "archived", "restored"]);
function assertAudit(context, audit, resourceId, previousVersion, nextVersion) {
  const metadata = audit?.metadata;
  const validMetadata = metadata === undefined || (
    metadata !== null && typeof metadata === "object" && !Array.isArray(metadata) &&
    Object.keys(metadata).length <= 20 &&
    Object.entries(metadata).every(([key, value]) =>
      /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key) &&
      (typeof value === "string" ? value.length <= 500 :
        typeof value === "number" ? Number.isFinite(value) :
          typeof value === "boolean")
    )
  );
  if (!audit || audit.actorId !== context.actorId || audit.requestId !== context.requestId ||
      audit.resourceType !== "content" || audit.resourceId !== resourceId ||
      !AUDIT_ACTIONS.has(audit.action) ||
      audit.previousVersion !== previousVersion || audit.nextVersion !== nextVersion ||
      !validMetadata) {
    throw new TypeError("The audit event does not match the CMS write.");
  }
}
function toDocument(row) {
  return row ? jsonValue(row.document) : null;
}
function toVersion(row) {
  return row ? {
    id: row.id, resourceId: row.resource_id, version: Number(row.version),
    snapshot: jsonValue(row.snapshot), createdAt: new Date(row.created_at).toISOString(),
    createdBy: row.created_by
  } : null;
}
function toAudit(row) {
  return row ? {
    id: row.id, actorId: row.actor_id, action: row.action, resourceType: "content",
    resourceId: row.resource_id, previousVersion: row.previous_version === null ? null : Number(row.previous_version),
    nextVersion: Number(row.next_version), occurredAt: new Date(row.occurred_at).toISOString(),
    requestId: row.request_id, ...(row.metadata ? { metadata: jsonValue(row.metadata) } : {})
  } : null;
}
function validateQuery(query = {}) {
  const limit = query.limit ?? 20;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new TypeError("CMS page size must be between 1 and 100.");
  const cursor = query.cursor ?? "0";
  if (typeof cursor !== "string" || !/^(0|[1-9][0-9]{0,8})$/.test(cursor)) throw new TypeError("Invalid CMS pagination cursor.");
  if (query.type && !TYPES.has(query.type)) throw new TypeError("Unsupported CMS content type.");
  if (query.status && !STATUSES.has(query.status)) throw new TypeError("Unsupported CMS status.");
  if (query.locale && !LOCALES.has(query.locale)) throw new TypeError("Unsupported CMS locale.");
  const search = String(query.search ?? "").trim().normalize("NFC");
  if (search.length > 120) throw new TypeError("CMS search text is too long.");
  return { limit, offset: Number(cursor), search };
}

export class PostgresCmsRepository {
  #pool;
  #id;
  #now;
  constructor(pool, { idFactory = randomUUID, now = () => new Date() } = {}) {
    if (!pool || typeof pool.connect !== "function" || typeof idFactory !== "function" || typeof now !== "function") {
      throw new TypeError("Postgres CMS repository requires a PostgreSQL pool with connect().");
    }
    this.#pool = pool;
    this.#id = idFactory;
    this.#now = now;
  }
  async #transaction(operation) {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const result = await operation(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      if (error?.code === "23505") {
        const duplicate = Object.assign(
          new Error("A content record with this identifier or type/slug already exists."),
          { code: "CMS_VALIDATION_FAILED", issues: [{ path: error.constraint?.includes("slug") ? "slug" : "id", code: "duplicate", message: "This value is already in use." }] }
        );
        throw duplicate;
      }
      throw error;
    } finally {
      client.release();
    }
  }
  async #lockIdempotency(client, operation, context, payload) {
    assertContext(context);
    const digest = fingerprint(payload);
    await client.query(
      `INSERT INTO qamariya_cms_idempotency (actor_id, operation, request_id, payload_fingerprint)
       VALUES ($1, $2, $3, $4) ON CONFLICT (actor_id, operation, request_id) DO NOTHING`,
      [context.actorId, operation, context.requestId, digest]
    );
    const result = await client.query(
      `SELECT payload_fingerprint, result FROM qamariya_cms_idempotency
       WHERE actor_id = $1 AND operation = $2 AND request_id = $3 FOR UPDATE`,
      [context.actorId, operation, context.requestId]
    );
    const prior = result.rows[0];
    if (!prior || prior.payload_fingerprint !== digest) {
      throw Object.assign(new Error("This request ID was already used with a different payload."), { code: "CMS_IDEMPOTENCY_CONFLICT" });
    }
    if (prior.result !== null) return jsonValue(prior.result);
    return null;
  }
  async #rememberIdempotency(client, operation, context, result) {
    await client.query(
      `UPDATE qamariya_cms_idempotency SET result = $4::jsonb
       WHERE actor_id = $1 AND operation = $2 AND request_id = $3`,
      [context.actorId, operation, context.requestId, JSON.stringify(result)]
    );
  }
  async #insertDocument(client, document, context, now) {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["qamariya-cms-order:" + document.type]);
    await client.query(
      `INSERT INTO qamariya_cms_documents
       (id, content_type, slug, status, version, document, updated_at, updated_by, published_at)
       VALUES ($1, $2, $3, $4, 1, $5::jsonb, $6, $7, $8)`,
      [document.id, document.type, document.slug, "draft",
        JSON.stringify({ ...document, status: "draft", version: 1, updatedAt: now.toISOString(), updatedBy: context.actorId }),
        now, context.actorId, null]
    );
    const saved = {
      ...document, status: "draft", version: 1, updatedAt: now.toISOString(), updatedBy: context.actorId,
      publishedAt: undefined, publishedBy: undefined
    };
    await this.#insertVersion(client, saved, context.actorId, now);
    await client.query(
      `INSERT INTO qamariya_cms_content_order (resource_id, content_type, position, updated_at, updated_by)
       VALUES ($1, $2, (SELECT COALESCE(MAX(position), -1) + 1 FROM qamariya_cms_content_order WHERE content_type = $2), $3, $4)
       ON CONFLICT (resource_id) DO NOTHING`,
      [document.id, document.type, now, context.actorId]
    );
    return saved;
  }
  async #insertVersion(client, document, actorId, now) {
    await client.query(
      `INSERT INTO qamariya_cms_versions (id, resource_id, version, snapshot, created_at, created_by)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
      [this.#id(), document.id, document.version, JSON.stringify(document), now, actorId]
    );
  }
  async #insertAudit(client, audit, now) {
    await client.query(
      `INSERT INTO qamariya_cms_audit
       (id, actor_id, action, resource_id, previous_version, next_version, occurred_at, request_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [this.#id(), audit.actorId, audit.action, audit.resourceId, audit.previousVersion,
        audit.nextVersion, now, audit.requestId, JSON.stringify(audit.metadata ?? {})]
    );
  }
  async list(query = {}) {
    const { limit, offset, search } = validateQuery(query);
    const values = [query.type ?? null, query.status ?? null, query.locale ?? null, search ? `%${search}%` : null, limit, offset];
    const [page, count] = await Promise.all([
      this.#pool.query(
        `SELECT d.document FROM qamariya_cms_documents d
         LEFT JOIN qamariya_cms_content_order ordering ON ordering.resource_id = d.id
         WHERE ($1::text IS NULL OR d.content_type = $1)
           AND ($2::text IS NULL OR d.status = $2)
           AND ($3::text IS NULL OR (d.document->'translations') ? $3)
           AND ($4::text IS NULL OR d.document::text ILIKE $4)
         ORDER BY d.content_type ASC, COALESCE(ordering.position, 2147483647) ASC, d.updated_at DESC, d.id ASC
         LIMIT $5 OFFSET $6`, values),
      this.#pool.query(
        `SELECT count(*)::int AS total FROM qamariya_cms_documents
         WHERE ($1::text IS NULL OR content_type = $1)
           AND ($2::text IS NULL OR status = $2)
           AND ($3::text IS NULL OR (document->'translations') ? $3)
           AND ($4::text IS NULL OR document::text ILIKE $4)`, values.slice(0, 4))
    ]);
    const items = page.rows.map(row => toDocument(row));
    const total = Number(count.rows[0]?.total ?? 0);
    const next = offset + items.length;
    return { items, total, nextCursor: next < total ? String(next) : null };
  }
  async reorder(type, ids, context) {
    if (!["project", "article"].includes(type)) throw new TypeError("Only projects and articles support manual ordering.");
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 500 ||
        ids.some(id => typeof id !== "string" || !id.trim() || id.length > 128) ||
        new Set(ids).size !== ids.length) {
      throw new TypeError("A unique, complete list of 1 to 500 CMS identifiers is required.");
    }
    assertContext(context, null);
    return this.#transaction(async client => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["qamariya-cms-order:" + type]);
      const replay = await this.#lockIdempotency(client, "reorder", context, { type, ids });
      if (replay !== null) return replay;
      const current = await client.query(
        `SELECT id FROM qamariya_cms_documents WHERE content_type = $1 ORDER BY id ASC FOR UPDATE`,
        [type]
      );
      const currentIds = current.rows.map(row => row.id);
      if (currentIds.length !== ids.length || currentIds.some(id => !ids.includes(id))) {
        throw Object.assign(new Error("The collection changed. Refresh the list before saving its order."), { code: "CMS_VERSION_CONFLICT" });
      }
      const now = this.#now();
      await client.query("DELETE FROM qamariya_cms_content_order WHERE content_type = $1", [type]);
      for (let position = 0; position < ids.length; position++) {
        await client.query(
          `INSERT INTO qamariya_cms_content_order (resource_id, content_type, position, updated_at, updated_by)
           VALUES ($1, $2, $3, $4, $5)`,
          [ids[position], type, position, now, context.actorId]
        );
      }
      await client.query(
        `INSERT INTO qamariya_cms_ordering_audit (id, actor_id, content_type, ordered_ids, occurred_at, request_id)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
        [this.#id(), context.actorId, type, JSON.stringify(ids), now, context.requestId]
      );
      const result = { type, ids: [...ids] };
      await this.#rememberIdempotency(client, "reorder", context, result);
      return result;
    });
  }
  async getById(id) {
    const result = await this.#pool.query("SELECT document FROM qamariya_cms_documents WHERE id = $1", [id]);
    return toDocument(result.rows[0]);
  }
  async getPublishedBySlug(type, slug, locale) {
    if (!TYPES.has(type) || !LOCALES.has(locale)) return null;
    const result = await this.#pool.query(
      `SELECT document FROM qamariya_cms_documents
       WHERE content_type = $1 AND slug = $2 AND status = 'published'
         AND (document->'translations') ? $3 LIMIT 1`, [type, slug, locale]);
    return toDocument(result.rows[0]);
  }
  async create(document, context) {
    assertContext(context);
    return this.#transaction(async client => {
      const now = this.#now();
      return this.#insertDocument(client, document, context, now);
    });
  }
  async createWithAudit(document, context, audit) {
    assertContext(context);
    assertAudit(context, audit, document.id, 0, 1);
    return this.#transaction(async client => {
      const replay = await this.#lockIdempotency(client, "create", context, { document, audit });
      if (replay !== null) return replay;
      const now = this.#now();
      const saved = await this.#insertDocument(client, document, context, now);
      await this.#insertAudit(client, audit, now);
      await this.#rememberIdempotency(client, "create", context, saved);
      return saved;
    });
  }
  async createManyWithAudit(documents, context, audits) {
    if (!Array.isArray(documents) || !documents.length || documents.length > 50 || !Array.isArray(audits) || documents.length !== audits.length) {
      throw new TypeError("Bulk content and audit arrays must contain between 1 and 50 aligned records.");
    }
    assertContext(context);
    const ids = new Set();
    const identities = new Set();
    documents.forEach((document, index) => {
      if (!document || typeof document !== "object" || Array.isArray(document) ||
          typeof document.id !== "string" || !document.id.trim() || document.id.length > 128 ||
          !TYPES.has(document.type) || typeof document.slug !== "string" ||
          !/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(document.slug) || document.slug.length > 60) {
        throw new TypeError("Bulk CMS content contains a malformed document identity.");
      }
      const identity = document.type + ":" + document.slug.normalize("NFC").toLocaleLowerCase("en");
      if (ids.has(document.id) || identities.has(identity)) {
        throw Object.assign(new Error("Bulk CMS content contains duplicate IDs or type/slug identities."), {
          code: "CMS_VALIDATION_FAILED",
          issues: [{ path: ids.has(document.id) ? "id" : "slug", code: "duplicate", message: "This value appears more than once in the import." }]
        });
      }
      ids.add(document.id);
      identities.add(identity);
      assertAudit(context, audits[index], document.id, 0, 1);
    });
    const normalizedDocuments = documents.map(document => ({
      ...document,
      slug: document.slug.normalize("NFC").toLocaleLowerCase("en")
    }));
    return this.#transaction(async client => {
      const replay = await this.#lockIdempotency(client, "bulk-create", context, { documents: normalizedDocuments, audits });
      if (replay !== null) return replay;
      const now = this.#now();
      const saved = [];
      for (const document of normalizedDocuments) saved.push(await this.#insertDocument(client, document, context, now));
      for (const audit of audits) await this.#insertAudit(client, audit, now);
      await this.#rememberIdempotency(client, "bulk-create", context, saved);
      return saved;
    });
  }
  async update(id, patch, context) {
    assertContext(context);
    if (!Number.isSafeInteger(context.expectedVersion) || context.expectedVersion < 1) throw new TypeError("A positive expectedVersion is required.");
    return this.#transaction(async client => {
      const selected = await client.query("SELECT document FROM qamariya_cms_documents WHERE id = $1 FOR UPDATE", [id]);
      const current = toDocument(selected.rows[0]);
      if (!current) throw Object.assign(new Error("Content not found."), { code: "CMS_NOT_FOUND" });
      if (current.version !== context.expectedVersion) throw new CmsConflictError(context.expectedVersion, current.version);
      const now = this.#now();
      const candidate = { ...current, ...patch, version: current.version + 1, updatedAt: now.toISOString(), updatedBy: context.actorId };
      await this.#writeCandidate(client, candidate, context.expectedVersion);
      await this.#insertVersion(client, candidate, context.actorId, now);
      return candidate;
    });
  }
  async updateWithAudit(id, patch, context, audit) {
    assertContext(context);
    if (!Number.isSafeInteger(context.expectedVersion) || context.expectedVersion < 1) throw new TypeError("A positive expectedVersion is required.");
    return this.#transaction(async client => {
      const replay = await this.#lockIdempotency(client, "update", context, { id, patch, audit, expectedVersion: context.expectedVersion });
      if (replay !== null) return replay;
      const selected = await client.query("SELECT document FROM qamariya_cms_documents WHERE id = $1 FOR UPDATE", [id]);
      const current = toDocument(selected.rows[0]);
      if (!current) throw Object.assign(new Error("Content not found."), { code: "CMS_NOT_FOUND" });
      if (current.version !== context.expectedVersion) throw new CmsConflictError(context.expectedVersion, current.version);
      assertAudit(context, audit, id, current.version, current.version + 1);
      const now = this.#now();
      const candidate = { ...current, ...patch, version: current.version + 1, updatedAt: now.toISOString(), updatedBy: context.actorId };
      await this.#writeCandidate(client, candidate, context.expectedVersion);
      await this.#insertVersion(client, candidate, context.actorId, now);
      await this.#insertAudit(client, audit, now);
      await this.#rememberIdempotency(client, "update", context, candidate);
      return candidate;
    });
  }
  async #writeCandidate(client, candidate, expectedVersion) {
    const result = await client.query(
      `UPDATE qamariya_cms_documents
       SET content_type = $2, slug = $3, status = $4, version = $5, document = $6::jsonb,
           updated_at = $7, updated_by = $8, published_at = $9
       WHERE id = $1 AND version = $10`,
      [candidate.id, candidate.type, candidate.slug, candidate.status, candidate.version, JSON.stringify(candidate),
        candidate.updatedAt, candidate.updatedBy, candidate.publishedAt ?? null, expectedVersion]
    );
    if (result.rowCount !== 1) throw new CmsConflictError(expectedVersion, candidate.version - 1);
  }
  async getAuditTrail(resourceId, limit = 50) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new TypeError("Audit page size must be between 1 and 100.");
    const result = await this.#pool.query(
      "SELECT * FROM qamariya_cms_audit WHERE resource_id = $1 ORDER BY occurred_at DESC, id DESC LIMIT $2",
      [resourceId, limit]);
    return result.rows.map(toAudit);
  }
  async listVersions(resourceId, limit = 20) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new TypeError("Version page size must be between 1 and 50.");
    const result = await this.#pool.query(
      "SELECT * FROM qamariya_cms_versions WHERE resource_id = $1 ORDER BY version DESC LIMIT $2",
      [resourceId, limit]);
    return result.rows.map(toVersion);
  }
  async getVersion(resourceId, version) {
    const result = await this.#pool.query(
      "SELECT * FROM qamariya_cms_versions WHERE resource_id = $1 AND version = $2 LIMIT 1",
      [resourceId, version]);
    return toVersion(result.rows[0]);
  }
}
