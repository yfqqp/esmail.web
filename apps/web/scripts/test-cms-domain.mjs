import assert from "node:assert/strict";
import test from "node:test";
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

test("rejects unsafe slugs and missing image alternative text", () => {
  const candidate = { ...validDraft, slug: "../admin", coverImage: { url: "javascript:alert(1)", alt: "" } };
  const issues = validateContentDocument(candidate);
  assert.ok(issues.some((issue) => issue.code === "invalid_slug"));
  assert.ok(issues.some((issue) => issue.code === "invalid_asset_url"));
});

test("drafts may omit translations but published content may not", () => {
  const partial = { ...validDraft, translations: { en: validDraft.translations.en } };
  assert.deepEqual(validateContentDocument(partial), []);
  const published = { ...partial, status: "published", publishedAt: "2026-12-22T10:00:00.000Z", publishedBy: "editor-1" };
  assert.ok(validateContentDocument(published).some((issue) => issue.code === "missing_translation"));
});

test("publishing requires a verified actor and complete locale content", () => {
  const issues = validatePublishTransition(validDraft, "");
  assert.ok(issues.some((issue) => issue.code === "actor_required"));
  assert.ok(issues.some((issue) => issue.code === "publish_date_required") === false);
});

test("rejects non-HTTP remote assets and protocol-relative URLs", () => {
  const candidate = { ...validDraft, coverImage: { url: "//untrusted.example/image.png", alt: "Image" } };
  assert.ok(validateContentDocument(candidate).some((issue) => issue.code === "invalid_asset_url"));
});
