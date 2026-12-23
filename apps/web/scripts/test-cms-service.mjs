import assert from "node:assert/strict";
import test from "node:test";
import { CmsContentService, CmsRequestError, CmsValidationError, CmsNotFoundError } from "../lib/cms/content-service.ts";
import { CmsConflictError, CmsPermissionError } from "../lib/cms/repository-errors.mjs";

const translations = {
  ar: { title: "الخزان الذكي", summary: "نظام مراقبة المياه", body: "تفاصيل المشروع." },
  en: { title: "Smart Tank", summary: "A water monitoring system", body: "Project details." },
  ru: { title: "Умный бак", summary: "Система контроля воды", body: "Описание проекта." }
};
const fixture = () => ({
  id: "project-smart-tank", type: "project", slug: "smart-tank", status: "draft", version: 3,
  translations, tags: ["robotics"], updatedAt: "2026-12-22T10:00:00.000Z", updatedBy: "editor-1"
});

function harness({ roles = ["owner"], assuranceLevel = "aal2", authenticated = true, existing = fixture() } = {}) {
  let document = existing;
  const audit = [];
  const calls = [];
  const versions = existing ? [{ id: "version-" + existing.version, resourceId: existing.id, version: existing.version, snapshot: structuredClone(existing), createdAt: existing.updatedAt, createdBy: existing.updatedBy }] : [];
  const repository = {
    async list() { return { items: [], nextCursor: null, total: 0 }; },
    async getById() { return document; },
    async getPublishedBySlug() { return null; },
    async listVersions(id, limit = 20) { return versions.filter((item) => item.resourceId === id).sort((a, b) => b.version - a.version).slice(0, limit); },
    async getVersion(id, version) { return versions.find((item) => item.resourceId === id && item.version === version) ?? null; },
    async create() { throw new Error("mutations must use createWithAudit"); },
    async createWithAudit(input, context, event) {
      calls.push({ input, context, event, operation: "create" });
      document = { ...input, version: 1, updatedAt: new Date().toISOString(), updatedBy: context.actorId };
      versions.push({ id: "version-" + document.version, resourceId: document.id, version: document.version, snapshot: structuredClone(document), createdAt: document.updatedAt, createdBy: context.actorId });
      audit.push({ ...event, id: "audit-" + audit.length, occurredAt: new Date().toISOString() });
      return document;
    },
    async createManyWithAudit(inputs, context, events) {
      calls.push({ inputs, context, events, operation: "bulk-create" });
      const created = inputs.map((input) => ({ ...input, version: 1, updatedAt: new Date().toISOString(), updatedBy: context.actorId }));
      for (let index = 0; index < created.length; index += 1) {
        const item = created[index];
        versions.push({ id: "version-" + item.id + "-1", resourceId: item.id, version: 1, snapshot: structuredClone(item), createdAt: item.updatedAt, createdBy: context.actorId });
        audit.push({ ...events[index], id: "audit-" + audit.length, occurredAt: new Date().toISOString() });
      }
      document = created[0] ?? document;
      return created;
    },
    async update() { throw new Error("mutations must use updateWithAudit"); },
    async updateWithAudit(id, patch, context, event) {
      calls.push({ id, patch, context, event });
      if (!versions.some((item) => item.resourceId === id && item.version === document.version)) versions.push({ id: "version-" + document.version, resourceId: id, version: document.version, snapshot: structuredClone(document), createdAt: document.updatedAt, createdBy: document.updatedBy });
      document = { ...document, ...patch, version: document.version + 1, updatedAt: new Date().toISOString(), updatedBy: context.actorId };
      versions.push({ id: "version-" + document.version, resourceId: id, version: document.version, snapshot: structuredClone(document), createdAt: document.updatedAt, createdBy: context.actorId });
      audit.push({ ...event, id: "audit-" + audit.length, occurredAt: new Date().toISOString() });
      return document;
    },
    async getAuditTrail(id, limit) { return audit.filter((event) => event.resourceId === id).slice(0, limit); }
  };
  const authorizer = { async resolvePrincipal() { return { id: "actor-1", roles, authenticated, assuranceLevel }; } };
  return { service: new CmsContentService(repository, authorizer), repository, calls, audit, versions, getDocument: () => document };
}

test("saving a draft persists the new version and audit event through one repository operation", async () => {
  const h = harness();
  const saved = await h.service.saveDraft("project-smart-tank", { slug: "smart-tank-v2" }, 3, "req-00000001");
  assert.equal(saved.version, 4);
  assert.equal(saved.slug, "smart-tank-v2");
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].event.action, "updated");
  assert.equal(h.calls[0].event.previousVersion, 3);
  assert.equal(h.calls[0].event.nextVersion, 4);
  assert.equal(h.calls[0].context.expectedVersion, 3);
});

test("rejects stale versions before asking the repository to mutate", async () => {
  const h = harness();
  await assert.rejects(() => h.service.saveDraft("project-smart-tank", {}, 2, "req-00000002"), CmsConflictError);
  assert.equal(h.calls.length, 0);
});

test("publishing requires AAL2, complete translations and atomic audit persistence", async () => {
  const denied = harness({ assuranceLevel: "aal1" });
  await assert.rejects(() => denied.service.publish("project-smart-tank", 3, "req-00000003"), CmsPermissionError);
  assert.equal(denied.calls.length, 0);

  const allowed = harness();
  await allowed.service.submitForReview("project-smart-tank", 3, "req-00000004");
  const saved = await allowed.service.publish("project-smart-tank", 4, "req-00000022");
  assert.equal(saved.status, "published");
  assert.equal(allowed.calls[1].event.action, "published");
  assert.equal(allowed.calls[1].event.nextVersion, 5);
});

test("refuses publication when any locale is incomplete", async () => {
  const h = harness({ existing: { ...fixture(), translations: { en: translations.en } } });
  await assert.rejects(() => h.service.submitForReview("project-smart-tank", 3, "req-00000005"), CmsValidationError);
  assert.equal(h.calls.length, 0);
});

test("archiving requires AAL2 and records an audit event in the same mutation", async () => {
  const h = harness();
  const saved = await h.service.archive("project-smart-tank", 3, "req-00000006");
  assert.equal(saved.status, "archived");
  assert.equal(h.calls[0].event.action, "archived");
});

test("audit trail reads require AAL2 and enforce bounded pagination", async () => {
  const h = harness();
  await h.service.saveDraft("project-smart-tank", {}, 3, "req-00000007");
  const events = await h.service.getAuditTrail("project-smart-tank", 10);
  assert.equal(events.length, 1);
  const low = harness({ assuranceLevel: "aal1" });
  await assert.rejects(() => low.service.getAuditTrail("project-smart-tank"), CmsPermissionError);
  await assert.rejects(() => h.service.getAuditTrail("project-smart-tank", 101), CmsRequestError);
});

test("validates request IDs and missing content without writing", async () => {
  const h = harness();
  await assert.rejects(() => h.service.saveDraft("project-smart-tank", {}, 3, "short"), CmsRequestError);
  assert.equal(h.calls.length, 0);
  const missing = harness({ existing: null });
  await assert.rejects(() => missing.service.archive("unknown", 1, "req-00000008"), CmsNotFoundError);
});

test("draft editing is restricted to draft content and never silently unpublishes or resets workflow state", async () => {
  for (const status of ["review", "published", "archived"]) {
    const existing = { ...fixture(), status, ...(status === "published" ? { publishedAt: "2026-12-01T10:00:00.000Z", publishedBy: "actor-2" } : {}) };
    const h = harness({ existing });
    await assert.rejects(
      () => h.service.saveDraft("project-smart-tank", { slug: "changed" }, 3, "req-00000009"),
      (error) => error instanceof CmsRequestError && /Only draft content/.test(error.message)
    );
    assert.equal(h.calls.length, 0);
    assert.equal(h.getDocument().status, status);
    assert.equal(h.getDocument().slug, "smart-tank");
  }
  const draft = harness();
  const saved = await draft.service.saveDraft("project-smart-tank", { slug: "smart-tank-v2" }, 3, "req-00000029");
  assert.equal(saved.status, "draft");
  assert.equal(saved.slug, "smart-tank-v2");
});

test("archiving an already archived document is rejected without creating another version", async () => {
  const h = harness({ existing: { ...fixture(), status: "archived" } });
  await assert.rejects(
    () => h.service.archive("project-smart-tank", 3, "req-00000030"),
    (error) => error instanceof CmsRequestError && /already archived/.test(error.message)
  );
  assert.equal(h.calls.length, 0);
  assert.equal(h.getDocument().status, "archived");
});

test("creates a validated draft and persists its creation audit event atomically", async () => {
  const h = harness({ existing: null });
  const input = {
    id: "project-new-robot",
    type: "project",
    slug: "new-robot",
    status: "published",
    translations,
    tags: ["robotics"]
  };
  const created = await h.service.createDraft(input, "req-00000010");
  assert.equal(created.status, "draft");
  assert.equal(created.version, 1);
  assert.equal(created.updatedBy, "actor-1");
  assert.equal(created.publishedAt, undefined);
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].operation, "create");
  assert.equal(h.calls[0].event.action, "created");
  assert.equal(h.calls[0].event.previousVersion, 0);
  assert.equal(h.calls[0].event.nextVersion, 1);
  assert.equal(h.calls[0].context.expectedVersion, null);
});

test("rejects invalid create payloads and request IDs before repository writes", async () => {
  const h = harness({ existing: null });
  await assert.rejects(() => h.service.createDraft({ id: "bad", type: "unknown", slug: "../bad", status: "draft", translations }, "req-00000011"), CmsValidationError);
  await assert.rejects(() => h.service.createDraft({ id: "project-ok", type: "project", slug: "ok", status: "draft", translations }, "short"), CmsRequestError);
  assert.equal(h.calls.length, 0);
});

test("rejects server-owned and unknown fields in draft patches", async () => {
  const h = harness();
  await assert.rejects(
    () => h.service.saveDraft("project-smart-tank", { id: "attacker-controlled", status: "published" }, 3, "req-00000012"),
    CmsRequestError
  );
  assert.equal(h.calls.length, 0);
  assert.equal(h.getDocument().id, "project-smart-tank");
});

test("review workflow requires complete localized content and records submission atomically", async () => {
  const h = harness();
  const reviewed = await h.service.submitForReview("project-smart-tank", 3, "req-00000013");
  assert.equal(reviewed.status, "review");
  assert.equal(h.calls[0].patch.status, "review");
  assert.equal(h.calls[0].event.action, "submitted_for_review");
  assert.equal(h.calls[0].event.nextVersion, 4);
});

test("incomplete translations cannot enter review and reviewers need the review capability", async () => {
  const incomplete = harness({ existing: { ...fixture(), translations: { en: translations.en } } });
  await assert.rejects(() => incomplete.service.submitForReview("project-smart-tank", 3, "req-00000014"), CmsValidationError);
  const translator = harness({ roles: ["translator"] });
  await assert.rejects(() => translator.service.submitForReview("project-smart-tank", 3, "req-00000015"), CmsPermissionError);
  assert.equal(incomplete.calls.length, 0);
  assert.equal(translator.calls.length, 0);
});

test("publishing is blocked until content has passed through review", async () => {
  const h = harness();
  await assert.rejects(() => h.service.publish("project-smart-tank", 3, "req-00000016"), CmsRequestError);
  assert.equal(h.calls.length, 0);
  await h.service.submitForReview("project-smart-tank", 3, "req-00000017");
  const published = await h.service.publish("project-smart-tank", 4, "req-00000018");
  assert.equal(published.status, "published");
  assert.equal(h.calls[1].event.action, "published");
  assert.equal(h.calls[1].context.expectedVersion, 4);
});

test("review can be withdrawn to draft with a versioned audit event", async () => {
  const h = harness({ existing: { ...fixture(), status: "review" } });
  const draft = await h.service.withdrawFromReview("project-smart-tank", 3, "req-00000019");
  assert.equal(draft.status, "draft");
  assert.equal(h.calls[0].event.action, "updated");
});

test("archived content can be restored only by an AAL2 archive-capable principal", async () => {
  const h = harness({ existing: { ...fixture(), status: "archived" } });
  const restored = await h.service.restoreArchived("project-smart-tank", 3, "req-00000020");
  assert.equal(restored.status, "draft");
  assert.equal(h.calls[0].event.action, "restored");
  const low = harness({ roles: ["editor"], assuranceLevel: "aal1", existing: { ...fixture(), status: "archived" } });
  await assert.rejects(() => low.service.restoreArchived("project-smart-tank", 3, "req-00000021"), CmsPermissionError);
});

test("lists immutable content versions newest first under read permission", async () => {
  const h = harness();
  await h.service.saveDraft("project-smart-tank", { slug: "smart-tank-v2" }, 3, "req-00000022");
  const versions = await h.service.listVersions("project-smart-tank", 10);
  assert.deepEqual(versions.map((item) => item.version), [4, 3]);
  await assert.rejects(() => h.service.listVersions("project-smart-tank", 51), CmsRequestError);
});

test("restores a historical version as a new draft version and records its source", async () => {
  const h = harness();
  await h.service.saveDraft("project-smart-tank", { slug: "smart-tank-v2" }, 3, "req-00000023");
  const restored = await h.service.restoreVersion("project-smart-tank", 3, 4, "req-00000024");
  assert.equal(restored.slug, "smart-tank");
  assert.equal(restored.status, "draft");
  assert.equal(restored.version, 5);
  assert.equal(h.calls[1].event.metadata.restoredFromVersion, 3);
  assert.equal(h.calls[1].context.expectedVersion, 4);
});

test("rejects missing historical versions and stale restore requests without writes", async () => {
  const h = harness();
  await assert.rejects(() => h.service.restoreVersion("project-smart-tank", 99, 3, "req-00000025"), CmsNotFoundError);
  await assert.rejects(() => h.service.restoreVersion("project-smart-tank", 3, 2, "req-00000026"), CmsConflictError);
  assert.equal(h.calls.length, 0);
});

test("bulk import validates every record before one atomic repository write and forces drafts", async () => {
  const h = harness({ existing: null });
  const source = ["project-one", "project-two"].map((id, index) => ({
    id, type: "project", slug: "project-" + (index + 1), status: "published",
    publishedAt: "2026-12-01T10:00:00.000Z", publishedBy: "old-author",
    translations, tags: ["robotics"]
  }));
  const imported = await h.service.importDrafts(source, "req-bulk0001");
  assert.equal(imported.length, 2);
  assert.deepEqual(imported.map((item) => item.status), ["draft", "draft"]);
  assert.deepEqual(imported.map((item) => item.version), [1, 1]);
  assert.ok(imported.every((item) => item.publishedAt === undefined && item.publishedBy === undefined));
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].operation, "bulk-create");
  assert.equal(h.calls[0].events.length, 2);
  assert.ok(h.calls[0].events.every((event) => event.metadata.source === "bulk_import"));
});

test("bulk import rejects duplicate IDs, duplicate type slugs, invalid records and oversized batches before writes", async () => {
  const h = harness({ existing: null });
  const make = (id, slug) => ({ id, type: "project", slug, status: "draft", translations });
  await assert.rejects(() => h.service.importDrafts([make("same", "one"), make("same", "two")], "req-bulk0002"), CmsRequestError);
  await assert.rejects(() => h.service.importDrafts([make("one", "same"), make("two", "same")], "req-bulk0003"), CmsRequestError);
  await assert.rejects(() => h.service.importDrafts([make("valid", "valid"), { id: "bad", type: "wrong", slug: "../bad", translations }], "req-bulk0004"), CmsValidationError);
  await assert.rejects(() => h.service.importDrafts(Array.from({ length: 51 }, (_, index) => make("id-" + index, "slug-" + index)), "req-bulk0005"), CmsRequestError);
  await assert.rejects(() => h.service.importDrafts([make("valid", "valid")], "bad"), CmsRequestError);
  assert.equal(h.calls.length, 0);
});

test("bulk import requires content write permission and enforces the 2 MB payload cap", async () => {
  const denied = harness({ roles: ["viewer"], existing: null });
  await assert.rejects(() => denied.service.importDrafts([{ id: "x" }], "req-bulk0006"), CmsPermissionError);
  const h = harness({ existing: null });
  const huge = { id: "huge", type: "article", slug: "huge", status: "draft", translations: { en: { title: "Large", summary: "Large", body: "x".repeat(2_100_000) } } };
  await assert.rejects(() => h.service.importDrafts([huge], "req-bulk0007"), CmsRequestError);
  assert.equal(h.calls.length, 0);
});

test("reads a CMS document only for authenticated principals with content read capability", async () => {
  const h = harness();
  const document = await h.service.getById("project-smart-tank");
  assert.equal(document.id, "project-smart-tank");
  const viewer = harness({ roles: ["viewer"] });
  assert.equal((await viewer.service.getById("project-smart-tank")).status, "draft");
  const anonymous = harness({ authenticated: false });
  await assert.rejects(() => anonymous.service.getById("project-smart-tank"), CmsPermissionError);
  const missing = harness({ existing: null });
  await assert.rejects(() => missing.service.getById("missing"), CmsNotFoundError);
});
