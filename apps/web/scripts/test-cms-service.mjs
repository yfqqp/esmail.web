import assert from "node:assert/strict";
import test from "node:test";
import { CmsContentService, CmsRequestError, CmsValidationError, CmsNotFoundError } from "../lib/cms/content-service.ts";
import { CmsAal2RequiredError, CmsConflictError, CmsPermissionError } from "../lib/cms/repository-errors.mjs";
import { hasCmsCapability } from "../lib/cms/permissions.mjs";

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
    async reorder(type, ids, context) { calls.push({ type, ids, context, operation: "reorder" }); return { type, ids }; },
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

test("saves tags and cover-image alternative text together in one audited draft update", async () => {
  const coverImage = {
    url: "https://cdn.example.test/cover.webp",
    alt: "Old cover description",
    width: 1200,
    height: 630,
    mimeType: "image/webp"
  };
  const h = harness({ existing: { ...fixture(), coverImage } });
  const saved = await h.service.saveDraft("project-smart-tank", {
    tags: ["robotics", "mechatronics"],
    coverImage: { ...coverImage, alt: "A robotics prototype on a workbench" }
  }, 3, "req-global0001");

  assert.deepEqual(saved.tags, ["robotics", "mechatronics"]);
  assert.equal(saved.coverImage.alt, "A robotics prototype on a workbench");
  assert.equal(saved.coverImage.url, coverImage.url);
  assert.equal(saved.version, 4);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.calls[0].patch.tags, ["robotics", "mechatronics"]);
  assert.equal(h.calls[0].patch.coverImage.alt, "A robotics prototype on a workbench");
  assert.equal(h.calls[0].event.action, "updated");
});

test("rejects invalid global metadata before the repository writes", async () => {
  const coverImage = { url: "https://cdn.example.test/cover.webp", alt: "Existing description" };
  const h = harness({ existing: { ...fixture(), coverImage } });
  await assert.rejects(() => h.service.saveDraft("project-smart-tank", {
    tags: ["robotics", "ROBOTICS"],
    coverImage: { ...coverImage, alt: " " }
  }, 3, "req-global0002"), CmsValidationError);
  assert.equal(h.calls.length, 0);
});

test("rejects stale versions before asking the repository to mutate", async () => {
  const h = harness();
  await assert.rejects(() => h.service.saveDraft("project-smart-tank", {}, 2, "req-00000002"), CmsConflictError);
  assert.equal(h.calls.length, 0);
});

test("publishing requires AAL2, complete translations and atomic audit persistence", async () => {
  const denied = harness({ assuranceLevel: "aal1" });
  await assert.rejects(() => denied.service.publish("project-smart-tank", 3, "req-00000003"), CmsAal2RequiredError);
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
  await assert.rejects(() => low.service.getAuditTrail("project-smart-tank"), CmsAal2RequiredError);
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
  assert.equal(h.calls[1].event.action, "restored");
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


test("public listing fails closed for malformed filter containers", async () => {
  const h = harness();
  for (const value of [null, undefined, [], "en", 42]) {
    await assert.rejects(() => h.service.listPublished(value), CmsRequestError);
  }
});

test("public listing rechecks publication, type and requested locale even if a repository ignores filters", async () => {
  const valid = {
    ...fixture(), status: "published", publishedAt: "2026-12-23T12:00:00.000Z",
    publishedBy: "publisher-1"
  };
  const h = harness();
  h.repository.list = async () => ({
    items: [
      valid,
      { ...valid, id: "draft-leak", status: "draft" },
      { ...valid, id: "wrong-type", type: "article" },
      { ...valid, id: "missing-locale", translations: { en: translations.en } }
    ],
    total: 4, nextCursor: null
  });
  const result = await h.service.listPublished({ locale: "ar", type: "project" });
  assert.deepEqual(result.items.map(item => item.id), ["project-smart-tank"]);
  assert.equal(result.total, 1, "unfiltered repository totals must not leak rejected draft or malformed rows");
  h.repository.list = async () => ({ items: [valid], total: 25, nextCursor: "2" });
  assert.equal((await h.service.listPublished({ locale: "ar", type: "project" })).total, 25);
  h.repository.list = async () => ({ items: "not-an-array", total: 1, nextCursor: null });
  await assert.rejects(() => h.service.listPublished({ locale: "ar" }), /malformed public content page/);
  h.repository.list = async () => ({ items: [valid], total: 1, nextCursor: "../private" });
  await assert.rejects(() => h.service.listPublished({ locale: "ar" }), /malformed public content page/);
  h.repository.list = async () => ({ items: [null], total: 1, nextCursor: null });
  assert.deepEqual((await h.service.listPublished({ locale: "ar" })).items, []);
});

test("public slug lookup never returns a repository record that violates its requested identity or locale", async () => {
  const h = harness();
  h.repository.getPublishedBySlug = async () => ({
    ...fixture(), status: "published", publishedAt: "2026-12-23T12:00:00.000Z",
    publishedBy: "publisher-1", slug: "different-slug"
  });
  assert.equal(await h.service.getPublishedBySlug("project", "smart-tank", "en"), null);
  h.repository.getPublishedBySlug = async () => ({
    ...fixture(), status: "draft"
  });
  assert.equal(await h.service.getPublishedBySlug("project", "smart-tank", "en"), null);
  await assert.rejects(() => h.service.getPublishedBySlug("project", "../private", "en"), CmsRequestError);
});

test("public slug delivery rejects structurally invalid published documents", async () => {
  const h = harness();
  h.repository.getPublishedBySlug = async () => ({
    ...fixture(), status: "published", publishedAt: "2026-12-23T12:00:00.000Z",
    publishedBy: "publisher-1", translations: { en: translations.en }
  });
  assert.equal(await h.service.getPublishedBySlug("project", "smart-tank", "en"), null);
  h.repository.getPublishedBySlug = async () => ({
    ...fixture(), status: "published", publishedAt: "not-a-date", publishedBy: "publisher-1"
  });
  assert.equal(await h.service.getPublishedBySlug("project", "smart-tank", "en"), null);
});

test("CMS capability matrix is deny-by-default and enforces AAL2 for privileged actions", () => {
  const allowed = {
    owner: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read", "ai:manage", "media:upload", "media:manage"],
    admin: ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read", "ai:manage", "media:upload", "media:manage"],
    editor: ["content:read", "content:write", "content:review", "media:upload"],
    translator: ["content:read", "content:write"],
    viewer: ["content:read"]
  };
  for (const [role, capabilities] of Object.entries(allowed)) {
    for (const capability of ["content:read", "content:write", "content:review", "content:publish", "content:archive", "audit:read", "ai:manage", "media:upload", "media:manage"]) {
      const expected = capabilities.includes(capability);
      assert.equal(hasCmsCapability({ id: "actor", authenticated: true, assuranceLevel: "aal2", roles: [role] }, capability), expected, role + " / " + capability);
      if (["content:publish", "content:archive", "audit:read", "ai:manage", "media:manage"].includes(capability)) {
        assert.equal(hasCmsCapability({ id: "actor", authenticated: true, assuranceLevel: "aal1", roles: [role] }, capability), false, role + " / " + capability + " at AAL1");
      }
    }
  }
  for (const principal of [null, {}, { id: "", authenticated: true, roles: ["owner"], assuranceLevel: "aal2" },
    { id: "actor", authenticated: false, roles: ["owner"], assuranceLevel: "aal2" },
    { id: "actor", authenticated: true, roles: ["root"], assuranceLevel: "aal2" }]) {
    assert.equal(hasCmsCapability(principal, "content:read"), false);
    assert.equal(hasCmsCapability(principal, "content:publish"), false);
  }
  assert.equal(hasCmsCapability({ id: "actor", authenticated: true, roles: ["owner"], assuranceLevel: "aal2" }, "unknown:capability"), false);
});

test("review and publish remain separate capabilities across role boundaries", async () => {
  const editor = harness({ roles: ["editor"], assuranceLevel: "aal2" });
  const reviewed = await editor.service.submitForReview("project-smart-tank", 3, "req-role0001");
  assert.equal(reviewed.status, "review");
  await assert.rejects(() => editor.service.publish("project-smart-tank", 4, "req-role0002"), CmsPermissionError);
  const translator = harness({ roles: ["translator"], assuranceLevel: "aal2" });
  await assert.rejects(() => translator.service.submitForReview("project-smart-tank", 3, "req-role0003"), CmsPermissionError);
  await assert.rejects(() => translator.service.archive("project-smart-tank", 3, "req-role0004"), CmsPermissionError);
});


test("saving one locale merges it into the existing translations without deleting other languages", async () => {
  const h = harness();
  const saved = await h.service.saveDraft("project-smart-tank", {
    translations: { en: { ...translations.en, title: "Updated English title" } }
  }, 3, "req-locale0001");

  assert.equal(saved.translations.en.title, "Updated English title");
  assert.equal(saved.translations.ar.title, translations.ar.title);
  assert.equal(saved.translations.ru.title, translations.ru.title);
  assert.equal(h.calls[0].patch.translations.ar.title, translations.ar.title);
  assert.equal(h.calls[0].patch.translations.ru.title, translations.ru.title);
});

test("creates an empty multilingual draft so editors can author each language independently", async () => {
  const h = harness({ existing: null });
  const created = await h.service.createDraft({
    id: "article-empty-draft",
    type: "article",
    slug: "article-empty-draft",
    status: "draft",
    translations: {},
    tags: []
  }, "req-locale0002");

  assert.deepEqual(created.translations, {});
  assert.equal(created.status, "draft");
  assert.equal(h.calls.length, 1);
});

test("rejects a historical snapshot whose embedded version does not match its version record", async () => {
  const h = harness();
  h.versions[0].snapshot.version = 2;
  await assert.rejects(() => h.service.restoreVersion("project-smart-tank", 3, 3, "req-bad-snapshot"), CmsNotFoundError);
  assert.equal(h.calls.length, 0);
});


test("manual ordering is limited to privileged AAL2 owners and admins", async () => {
  const h = harness();
  const ids = ["project-smart-tank", "project-smart-farm"];
  assert.deepEqual(await h.service.reorder("project", ids, "req-order0001"), { type: "project", ids });
  assert.equal(h.calls.at(-1).operation, "reorder");
  assert.equal(h.calls.at(-1).context.actorId, "actor-1");
  assert.equal(h.calls.at(-1).context.expectedVersion, null);
  const aal1 = harness({ assuranceLevel: "aal1" });
  await assert.rejects(() => aal1.service.reorder("project", ids, "req-order0002"), CmsAal2RequiredError);
  const editor = harness({ roles: ["editor"] });
  await assert.rejects(() => editor.service.reorder("project", ids, "req-order0003"), CmsPermissionError);
  await assert.rejects(() => h.service.reorder("experience", ids, "req-order0004"), CmsRequestError);
  await assert.rejects(() => h.service.reorder("project", ["same", "same"], "req-order0005"), CmsRequestError);
});
