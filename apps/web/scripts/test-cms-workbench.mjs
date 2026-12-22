import assert from "node:assert/strict";
import test from "node:test";
import {
  createCmsPreviewDraft, duplicateCmsPreviewDocument, filterCmsDocuments, getCmsTranslationCompleteness,
  isTranslationComplete, submitCmsPreviewForReview, summarizeCmsDocuments,
  updateCmsPreviewTranslation, restoreCmsPreviewArchived, rejectCmsPreviewReview, archiveCmsPreviewDocument, restoreCmsPreviewVersion
} from "../lib/cms/cms-workbench-model.mjs";

const translation = (title) => ({ title, summary: "A useful summary", body: "A sufficiently detailed body." });
const docs = [
  { id: "page-home", type: "page", slug: "home", status: "published", version: 3, translations: { ar: translation("الرئيسية"), en: translation("Home"), ru: translation("Главная") }, tags: ["main"], updatedAt: "2026-12-20T10:00:00Z" },
  { id: "project-robot", type: "project", slug: "robot", status: "review", version: 2, translations: { ar: translation("روبوت"), en: translation("Robot") }, tags: ["robotics"], updatedAt: "2026-12-21T10:00:00Z" },
  { id: "article-ai", type: "article", slug: "ai-notes", status: "draft", version: 1, translations: { en: translation("AI notes") }, tags: ["ai"], updatedAt: "2026-12-22T10:00:00Z" }
];

test("summarizes content lifecycle and translation gaps", () => {
  assert.deepEqual(summarizeCmsDocuments(docs), { total: 3, draft: 1, review: 1, published: 1, archived: 0, incompleteTranslations: 2 });
});
test("detects complete localized entries only when title, summary and body are non-empty", () => {
  assert.equal(isTranslationComplete(translation("Title")), true);
  assert.equal(isTranslationComplete({ title: "Title", summary: " ", body: "Body" }), false);
});
test("reports translation completeness in supported locale order", () => {
  assert.deepEqual(getCmsTranslationCompleteness(docs[0]), { complete: 3, total: 3, locales: ["ar", "en", "ru"] });
});
test("filters by query across localized fields, tags, status, type and locale", () => {
  assert.equal(filterCmsDocuments(docs, { query: "روبوت" }).items[0].id, "project-robot");
  assert.equal(filterCmsDocuments(docs, { status: "draft" }).items[0].id, "article-ai");
  assert.equal(filterCmsDocuments(docs, { type: "project", locale: "ar" }).total, 1);
  assert.equal(filterCmsDocuments(docs, { locale: "ru" }).total, 1);
});
test("paginates deterministically and clamps out-of-range pages", () => {
  const first = filterCmsDocuments(docs, { pageSize: 1, page: 1 });
  const last = filterCmsDocuments(docs, { pageSize: 1, page: 99 });
  assert.equal(first.items[0].id, "article-ai");
  assert.equal(last.page, 3);
  assert.equal(last.items[0].id, "page-home");
  assert.equal(last.hasNext, false);
});
test("updates a translation immutably and returns published content to draft", () => {
  const next = updateCmsPreviewTranslation(docs[0], "en", { title: "Updated home" }, "editor-1", "2026-12-22T12:00:00Z");
  assert.equal(next.status, "draft");
  assert.equal(next.version, 4);
  assert.equal(next.publishedAt, undefined);
  assert.equal(next.translations.en.title, "Updated home");
  assert.equal(docs[0].translations.en.title, "Home");
});
test("rejects unknown translation fields, unsafe value types and oversized text", () => {
  assert.throws(() => updateCmsPreviewTranslation(docs[0], "en", { status: "published" }, "editor-1"), /Only translation fields/);
  assert.throws(() => updateCmsPreviewTranslation(docs[0], "en", { title: 12 }, "editor-1"), /allowed size/);
  assert.throws(() => updateCmsPreviewTranslation(docs[0], "en", { body: "x".repeat(20_001) }, "editor-1"), /allowed size/);
  assert.throws(() => updateCmsPreviewTranslation(docs[0], "fr", { title: "X" }, "editor-1"), /Unsupported/);
});
test("requires complete translations before review and returns missing locales", () => {
  assert.throws(() => submitCmsPreviewForReview({ ...docs[1], status: "draft" }, "editor-1"), (error) => error.code === "CMS_TRANSLATIONS_INCOMPLETE" && error.missingLocales.join(",") === "ru");
});
test("submits a complete draft for review without publishing it", () => {
  const source = { ...docs[2], translations: { ar: translation("ملاحظات"), en: translation("Notes"), ru: translation("Заметки") } };
  const next = submitCmsPreviewForReview(source, "editor-1", "2026-12-22T12:00:00Z");
  assert.equal(next.status, "review");
  assert.equal(next.version, 2);
  assert.equal(next.publishedAt, undefined);
});
test("prevents submitting non-draft content and invalid actors", () => {
  assert.throws(() => submitCmsPreviewForReview(docs[0], "editor-1"), /Only draft/);
  assert.throws(() => submitCmsPreviewForReview(docs[2], ""), /editor identity/);
});
test("creates a minimal incomplete draft without inventing translated content", () => {
  const draft = createCmsPreviewDraft("new-page-123", "editor-1", "2026-12-22T12:00:00Z");
  assert.equal(draft.status, "draft");
  assert.equal(draft.version, 1);
  assert.deepEqual(draft.translations, {});
  assert.equal(draft.slug, "untitled-new-page-123");
  assert.notEqual(createCmsPreviewDraft("preview-second-456", "editor-1").slug, draft.slug);
  assert.throws(() => createCmsPreviewDraft("../unsafe", "editor-1"), /identifier/);
  assert.throws(() => createCmsPreviewDraft("new-page-123", "x".repeat(129)), /editor identity/);
});

test("duplicates localized content into a clean draft with independent nested data", () => {
  const source = { ...docs[0], coverImage: { url: "https://res.cloudinary.com/demo/image/upload/sample.webp", alt: { ar: "صورة", en: "Image", ru: "Изображение" } }, publishedAt: "2026-01-01T00:00:00Z", publishedBy: "owner" };
  const duplicate = duplicateCmsPreviewDocument(source, "copy-home-123", "editor-1", "2026-12-22T15:00:00Z");
  assert.equal(duplicate.id, "copy-home-123");
  assert.equal(duplicate.slug, "home-copy-home-123");
  assert.equal(duplicate.status, "draft");
  assert.equal(duplicate.version, 1);
  assert.equal(duplicate.translations.en.title, "Home");
  assert.notEqual(duplicate.translations, source.translations);
  assert.notEqual(duplicate.coverImage, source.coverImage);
  assert.deepEqual(duplicate.tags, source.tags);
  assert.equal(duplicate.publishedAt, undefined);
  assert.equal(duplicate.publishedBy, undefined);
  duplicate.translations.en.title = "Changed copy";
  assert.equal(source.translations.en.title, "Home");
});
test("rejects unsafe duplicate identifiers, missing actors and invalid source records", () => {
  assert.throws(() => duplicateCmsPreviewDocument(docs[0], "../unsafe", "editor-1"), /duplicate identifier/);
  assert.throws(() => duplicateCmsPreviewDocument(docs[0], "copy-home-123", ""), /editor identity/);
  assert.throws(() => duplicateCmsPreviewDocument({ ...docs[0], type: "unknown" }, "copy-home-123", "editor-1"), /source content/);
});

test("restores archived content as a new draft version and clears publication metadata", () => {
  const archived = { ...docs[0], status: "archived", publishedAt: "2026-01-01T00:00:00Z", publishedBy: "owner" };
  const restored = restoreCmsPreviewArchived(archived, "editor-1", "2026-12-22T12:00:00Z");
  assert.equal(restored.status, "draft");
  assert.equal(restored.version, archived.version + 1);
  assert.equal(restored.publishedAt, undefined);
  assert.equal(restored.publishedBy, undefined);
  assert.equal(archived.status, "archived");
});
test("prevents direct edits to archived content until it is restored", () => {
  const archived = { ...docs[0], status: "archived" };
  assert.throws(() => updateCmsPreviewTranslation(archived, "en", { title: "No" }, "editor-1"), /restored before editing/);
  assert.throws(() => updateCmsPreviewTranslation(docs[1], "en", { title: "No" }, "editor-1"), /returned to draft before editing/);
  assert.throws(() => restoreCmsPreviewArchived(docs[0], "editor-1"), /Only archived/);
  assert.throws(() => restoreCmsPreviewArchived(archived, "x".repeat(129)), /editor identity/);
});

test("returns review content to draft without publishing and increments the version", () => {
  const next = rejectCmsPreviewReview(docs[1], "reviewer-1", "2026-12-22T13:00:00Z");
  assert.equal(next.status, "draft");
  assert.equal(next.version, docs[1].version + 1);
  assert.equal(next.updatedBy, "reviewer-1");
  assert.equal(docs[1].status, "review");
});
test("rejects review rejection for non-review content and missing reviewer", () => {
  assert.throws(() => rejectCmsPreviewReview(docs[0], "reviewer-1"), /Only content in review/);
  assert.throws(() => rejectCmsPreviewReview(docs[1], ""), /editor identity/);
});
test("archives content as a new version and clears publication metadata", () => {
  const next = archiveCmsPreviewDocument(docs[0], "owner-1", "2026-12-22T13:00:00Z");
  assert.equal(next.status, "archived");
  assert.equal(next.version, docs[0].version + 1);
  assert.equal(next.publishedAt, undefined);
  assert.equal(next.publishedBy, undefined);
  assert.equal(docs[0].status, "published");
});
test("rejects archiving an archived record and missing actor", () => {
  assert.throws(() => archiveCmsPreviewDocument(docs[0], ""), /editor identity/);
  assert.throws(() => archiveCmsPreviewDocument({ ...docs[0], status: "archived" }, "owner-1"), /already archived/);
});

test("restores a historical CMS snapshot as a new draft version without overwriting history", () => {
  const current = { ...docs[0], version: 8, translations: { ...docs[0].translations, en: translation("Current title") }, status: "published", publishedAt: "2026-12-22T10:00:00Z", publishedBy: "owner" };
  const historical = { ...docs[0], version: 3 };
  const restored = restoreCmsPreviewVersion(current, historical, "owner-1", "2026-12-22T14:00:00Z");
  assert.equal(restored.version, 9);
  assert.equal(restored.status, "draft");
  assert.equal(restored.translations.en.title, "Home");
  assert.equal(restored.publishedAt, undefined);
  assert.equal(restored.publishedBy, undefined);
  assert.equal(current.translations.en.title, "Current title");
  assert.equal(historical.version, 3);
});
test("historical restore rejects mismatched records and invalid actors", () => {
  assert.throws(() => restoreCmsPreviewVersion(docs[0], { ...docs[1], version: 1 }, "owner-1"), /matching historical snapshot/);
  assert.throws(() => restoreCmsPreviewVersion(docs[0], docs[0], ""), /editor identity/);
});
