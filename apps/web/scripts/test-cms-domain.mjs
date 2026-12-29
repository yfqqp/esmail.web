import assert from "node:assert/strict";
import test from "node:test";
import { hasCmsCapability } from "../lib/cms/permissions.mjs";
import { validateContentDocument, validatePublishTransition } from "../lib/cms/content-schema.mjs";

const validDraft = {
  id: "project-smart-tank",
  type: "project",
  slug: "smart-tank",
  status: "draft",
  version: 1,
  translations: {
    ar: { title: "الخزان الذكي", summary: "نظام مراقبة مستوى المياه", body: "تفاصيل المشروع." },
    en: { title: "Smart Tank", summary: "A water-level monitoring system", body: "Project details." },
    ru: { title: "Умный бак", summary: "Система контроля уровня воды", body: "Описание проекта." }
  },
  coverImage: { url: "/assets/Gallery/image.webp", alt: "Prototype of the smart tank project" },
  tags: ["robotics", "arduino"],
  updatedAt: "2026-12-22T10:00:00.000Z",
  updatedBy: "editor-1"
};

test("accepts a complete localized draft", () => {
  assert.deepEqual(validateContentDocument(validDraft), []);
});

test("rejects unsafe slugs and unsafe or inaccessible images", () => {
  const candidate = { ...validDraft, slug: "../admin", coverImage: { url: "javascript:alert(1)", alt: "" } };
  const issues = validateContentDocument(candidate);
  assert.ok(issues.some((issue) => issue.code === "invalid_slug"));
  assert.ok(issues.some((issue) => issue.code === "invalid_asset_url"));
});

test("drafts may omit translations but published content may not", () => {
  const partial = { ...validDraft, translations: { en: validDraft.translations.en } };
  assert.deepEqual(validateContentDocument(partial), []);
  const published = { ...partial, status: "published", publishedAt: "2026-12-22T10:00:00.000Z", publishedBy: "editor-1" };
  const issues = validateContentDocument(published);
  assert.equal(issues.filter((issue) => issue.code === "missing_translation").length, 2);
});

test("publishing requires a verified actor and accepts a complete record", () => {
  assert.ok(validatePublishTransition(validDraft, "").some((issue) => issue.code === "actor_required"));
  assert.deepEqual(validatePublishTransition(validDraft, "owner-1"), []);
});

test("rejects protocol-relative asset URLs", () => {
  const candidate = { ...validDraft, coverImage: { url: "//untrusted.example/image.png", alt: "Image" } };
  assert.ok(validateContentDocument(candidate).some((issue) => issue.code === "invalid_asset_url"));
});

test("publishing and audit capabilities require AAL2", () => {
  const ownerAal1 = { id: "owner-1", roles: ["owner"], authenticated: true, assuranceLevel: "aal1" };
  const ownerAal2 = { ...ownerAal1, assuranceLevel: "aal2" };
  assert.equal(hasCmsCapability(ownerAal1, "content:write"), true);
  assert.equal(hasCmsCapability(ownerAal1, "content:publish"), false);
  assert.equal(hasCmsCapability(ownerAal2, "content:publish"), true);
  assert.equal(hasCmsCapability({ ...ownerAal2, authenticated: false }, "content:read"), false);
});

test("rejects backslash-obfuscated same-origin asset paths", () => {
  const candidate = { ...validDraft, coverImage: { url: "/" + String.fromCharCode(92) + "evil.example/image.webp", alt: "Cover" } };
  assert.ok(validateContentDocument(candidate).some((issue) => issue.code === "invalid_asset_url"));
});

test("rejects credential-bearing, whitespace-obfuscated and protocol-relative image URLs", () => {
  for (const url of [
    "https://user:pass@example.com/image.webp",
    "https://example.com\\\\@evil.example/image.webp",
    "//evil.example/image.webp",
    "/\\\\evil.example/image.webp",
    "/%2f%2fevil.example/image.webp"
  ]) {
    const candidate = { ...validDraft, coverImage: { url, alt: "Image" } };
    assert.ok(validateContentDocument(candidate).some((issue) => issue.code === "invalid_asset_url"), url);
  }
});

test("bounds body size, image dimensions, tags and rejects unknown fields", () => {
  const longBody = { ...validDraft, translations: { ...validDraft.translations, en: { ...validDraft.translations.en, body: "x".repeat(20001) } } };
  assert.ok(validateContentDocument(longBody).some((issue) => issue.code === "too_long"));
  const badImage = { ...validDraft, coverImage: { url: "/image.webp", alt: "Image", width: 0, mimeType: "image/svg+xml", onload: "alert(1)" } };
  const issues = validateContentDocument(badImage);
  assert.ok(issues.some((issue) => issue.code === "invalid_dimension"));
  assert.ok(issues.some((issue) => issue.code === "invalid_mime_type"));
  assert.ok(issues.some((issue) => issue.code === "unknown_field"));
});

test("rejects duplicate or oversized tag collections", () => {
  assert.ok(validateContentDocument({ ...validDraft, tags: ["Robotics", "robotics"] }).some((issue) => issue.code === "duplicate_tags"));
  assert.ok(validateContentDocument({ ...validDraft, tags: Array.from({ length: 31 }, (_, index) => "tag-" + index) }).some((issue) => issue.code === "invalid_tags"));
});

test("grants media upload only to owner, admin and editor roles", () => {
  const principal = (role) => ({ id: "actor", roles: [role], authenticated: true, assuranceLevel: "aal2" });
  assert.equal(hasCmsCapability(principal("owner"), "media:upload"), true);
  assert.equal(hasCmsCapability(principal("admin"), "media:upload"), true);
  assert.equal(hasCmsCapability(principal("editor"), "media:upload"), true);
  assert.equal(hasCmsCapability(principal("translator"), "media:upload"), false);
  assert.equal(hasCmsCapability(principal("viewer"), "media:upload"), false);
});

test("rejects encoded separators and traversal in same-origin asset URLs", () => {
  const base = {
    id: "safe-url-test", type: "project", slug: "safe-url-test", status: "draft", version: 1,
    translations: { en: { title: "Title", summary: "Summary", body: "Body" } },
    updatedAt: new Date().toISOString(), updatedBy: "editor"
  };
  for (const url of ["/assets/%2e%2e/private.webp", "/assets%2fprivate.webp", "/assets%5cprivate.webp", "/%2F%2Fevil.example/image.webp", "/assets/%zz.webp"]) {
    assert.ok(validateContentDocument({ ...base, coverImage: { url, alt: "Image" } }).some((issue) => issue.code === "invalid_asset_url"), url);
  }
  assert.deepEqual(validateContentDocument({ ...base, coverImage: { url: "/assets/profile.webp", alt: "Profile" } }), []);
});
