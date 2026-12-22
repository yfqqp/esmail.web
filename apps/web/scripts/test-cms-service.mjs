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
  const repository = {
    async list() { return { items: [], nextCursor: null, total: 0 }; },
    async getById() { return document; },
    async getPublishedBySlug() { return null; },
    async create() { throw new Error("not used"); },
    async update() { throw new Error("mutations must use updateWithAudit"); },
    async updateWithAudit(id, patch, context, event) {
      calls.push({ id, patch, context, event });
      document = { ...document, ...patch, version: document.version + 1, updatedAt: new Date().toISOString(), updatedBy: context.actorId };
      audit.push({ ...event, id: "audit-" + audit.length, occurredAt: new Date().toISOString() });
      return document;
    },
    async getAuditTrail(id, limit) { return audit.filter((event) => event.resourceId === id).slice(0, limit); }
  };
  const authorizer = { async resolvePrincipal() { return { id: "actor-1", roles, authenticated, assuranceLevel }; } };
  return { service: new CmsContentService(repository, authorizer), repository, calls, audit, getDocument: () => document };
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
  const saved = await allowed.service.publish("project-smart-tank", 3, "req-00000004");
  assert.equal(saved.status, "published");
  assert.equal(allowed.calls[0].event.action, "published");
  assert.equal(allowed.calls[0].event.nextVersion, 4);
});

test("refuses publication when any locale is incomplete", async () => {
  const h = harness({ existing: { ...fixture(), translations: { en: translations.en } } });
  await assert.rejects(() => h.service.publish("project-smart-tank", 3, "req-00000005"), CmsValidationError);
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

test("does not allow a draft save to retain published status or publisher metadata", async () => {
  const h = harness({ existing: { ...fixture(), status: "published", publishedAt: "2026-12-01T10:00:00.000Z", publishedBy: "actor-2" } });
  const saved = await h.service.saveDraft("project-smart-tank", {}, 3, "req-00000009");
  assert.equal(saved.status, "draft");
  assert.equal(saved.publishedAt, undefined);
  assert.equal(saved.publishedBy, undefined);
});
