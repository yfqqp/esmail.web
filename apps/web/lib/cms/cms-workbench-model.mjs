export const CMS_PREVIEW_LOCALES = Object.freeze(["ar", "en", "ru"]);
export const CMS_PREVIEW_STATUSES = Object.freeze(["draft", "review", "published", "archived"]);
export const CMS_PREVIEW_TYPES = Object.freeze(["page", "project", "experience", "achievement", "article"]);
const EDITABLE_FIELDS = new Set(["title", "summary", "body", "seoTitle", "seoDescription"]);
const LIMITS = Object.freeze({ title: 90, summary: 180, body: 20_000, seoTitle: 60, seoDescription: 160 });

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const copy = (value) => structuredClone(value);

export function summarizeCmsDocuments(documents) {
  const summary = { total: documents.length, draft: 0, review: 0, published: 0, archived: 0, incompleteTranslations: 0 };
  for (const document of documents) {
    if (CMS_PREVIEW_STATUSES.includes(document.status)) summary[document.status] += 1;
    if (CMS_PREVIEW_LOCALES.some((locale) => !isTranslationComplete(document.translations?.[locale]))) summary.incompleteTranslations += 1;
  }
  return summary;
}

export function isTranslationComplete(translation) {
  return record(translation) &&
    ["title", "summary", "body"].every((field) => typeof translation[field] === "string" && translation[field].trim().length > 0);
}

export function getCmsTranslationCompleteness(document) {
  const complete = CMS_PREVIEW_LOCALES.filter((locale) => isTranslationComplete(document.translations?.[locale]));
  return Object.freeze({ complete: complete.length, total: CMS_PREVIEW_LOCALES.length, locales: complete });
}

export function filterCmsDocuments(documents, options = {}) {
  const query = typeof options.query === "string" ? options.query.trim().toLocaleLowerCase() : "";
  const status = options.status ?? "all";
  const type = options.type ?? "all";
  const locale = options.locale ?? "all";
  const pageSize = Number.isInteger(options.pageSize) ? Math.min(50, Math.max(1, options.pageSize)) : 8;
  const page = Number.isInteger(options.page) ? Math.max(1, options.page) : 1;
  const filtered = documents.filter((document) => {
    if (status !== "all" && document.status !== status) return false;
    if (type !== "all" && document.type !== type) return false;
    if (locale !== "all" && !document.translations?.[locale]) return false;
    if (!query) return true;
    const searchable = [
      document.id, document.slug, document.type, ...(document.tags ?? []),
      ...Object.values(document.translations ?? {}).flatMap((translation) =>
        record(translation) ? [translation.title, translation.summary, translation.body] : [])
    ].filter((value) => typeof value === "string").join(" ").toLocaleLowerCase();
    return searchable.includes(query);
  }).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)) || a.id.localeCompare(b.id));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  return Object.freeze({
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page: currentPage,
    pageSize,
    totalPages,
    hasPrevious: currentPage > 1,
    hasNext: currentPage < totalPages
  });
}

export function updateCmsPreviewTranslation(document, locale, patch, actor, now = new Date().toISOString()) {
  if (!CMS_PREVIEW_LOCALES.includes(locale)) throw new TypeError("Unsupported content locale.");
  if (document.status === "archived") throw new Error("Archived content must be restored before editing.");
  if (document.status === "review") throw new Error("Content in review must be returned to draft before editing.");
  if (!record(patch) || Object.keys(patch).length === 0 || Object.keys(patch).some((key) => !EDITABLE_FIELDS.has(key))) {
    throw new TypeError("Only translation fields may be edited.");
  }
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) throw new TypeError("An editor identity is required.");
  for (const [field, value] of Object.entries(patch)) {
    if (typeof value !== "string" || value.length > LIMITS[field]) throw new RangeError("Translation field exceeds its allowed size.");
  }
  const translations = copy(document.translations ?? {});
  translations[locale] = { ...(translations[locale] ?? {}), ...copy(patch) };
  return {
    ...document,
    translations,
    status: document.status === "archived" ? "archived" : "draft",
    publishedAt: undefined,
    publishedBy: undefined,
    version: document.version + 1,
    updatedAt: now,
    updatedBy: actor
  };
}

export function submitCmsPreviewForReview(document, actor, now = new Date().toISOString()) {
  if (document.status !== "draft") throw new Error("Only draft content can be submitted for review.");
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) throw new TypeError("An editor identity is required.");
  const missing = CMS_PREVIEW_LOCALES.filter((locale) => !isTranslationComplete(document.translations?.[locale]));
  if (missing.length) {
    const error = new Error("All Arabic, English and Russian translations must be complete before review.");
    error.code = "CMS_TRANSLATIONS_INCOMPLETE";
    error.missingLocales = missing;
    throw error;
  }
  return { ...document, status: "review", version: document.version + 1, updatedAt: now, updatedBy: actor };
}

export function createCmsPreviewDraft(id, actor, now = new Date().toISOString()) {
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{2,63}$/.test(id)) throw new TypeError("A valid draft identifier is required.");
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) throw new TypeError("An editor identity is required.");
  return {
    id,
    type: "page",
    slug: "untitled-" + id.replace(/^preview-/, "").slice(0, 100),
    status: "draft",
    version: 1,
    translations: {},
    tags: [],
    updatedAt: now,
    updatedBy: actor
  };
}

export function duplicateCmsPreviewDocument(document, id, actor, now = new Date().toISOString()) {
  if (!record(document) || !CMS_PREVIEW_TYPES.includes(document.type) || typeof document.slug !== "string") {
    throw new TypeError("A valid source content record is required.");
  }
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{2,63}$/.test(id)) {
    throw new TypeError("A valid duplicate identifier is required.");
  }
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) {
    throw new TypeError("An editor identity is required.");
  }
  const slugBase = document.slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "content";
  const suffix = id.replace(/[^a-z0-9-]/g, "-").slice(-8);
  return {
    ...document,
    id,
    slug: slugBase + "-copy-" + suffix,
    status: "draft",
    version: 1,
    translations: copy(document.translations ?? {}),
    ...(document.coverImage === undefined ? { coverImage: undefined } : { coverImage: copy(document.coverImage) }),
    tags: copy(document.tags ?? []),
    publishedAt: undefined,
    publishedBy: undefined,
    updatedAt: now,
    updatedBy: actor
  };
}

export function restoreCmsPreviewArchived(document, actor, now = new Date().toISOString()) {
  if (document.status !== "archived") throw new Error("Only archived content can be restored.");
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) throw new TypeError("An editor identity is required.");
  return {
    ...document,
    status: "draft",
    publishedAt: undefined,
    publishedBy: undefined,
    version: document.version + 1,
    updatedAt: now,
    updatedBy: actor
  };
}

export function rejectCmsPreviewReview(document, actor, now = new Date().toISOString()) {
  if (document.status !== "review") throw new Error("Only content in review can be returned to draft.");
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) throw new TypeError("An editor identity is required.");
  return { ...document, status: "draft", version: document.version + 1, updatedAt: now, updatedBy: actor };
}

export function archiveCmsPreviewDocument(document, actor, now = new Date().toISOString()) {
  if (document.status === "archived") throw new Error("Content is already archived.");
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) throw new TypeError("An editor identity is required.");
  return {
    ...document,
    status: "archived",
    publishedAt: undefined,
    publishedBy: undefined,
    version: document.version + 1,
    updatedAt: now,
    updatedBy: actor
  };
}

export function restoreCmsPreviewVersion(document, snapshot, actor, now = new Date().toISOString()) {
  if (!document || !snapshot || typeof snapshot !== "object" || snapshot.id !== document.id) {
    throw new TypeError("A matching historical snapshot is required.");
  }
  if (!Number.isSafeInteger(document.version) || document.version < 1 || !Number.isSafeInteger(snapshot.version) || snapshot.version < 1) {
    throw new TypeError("Both current and historical versions must be valid.");
  }
  if (typeof actor !== "string" || !actor.trim() || actor.length > 128) {
    throw new TypeError("An editor identity is required.");
  }
  return {
    ...document,
    type: snapshot.type,
    slug: snapshot.slug,
    translations: structuredClone(snapshot.translations),
    ...(snapshot.coverImage === undefined ? { coverImage: undefined } : { coverImage: structuredClone(snapshot.coverImage) }),
    tags: structuredClone(snapshot.tags ?? []),
    status: "draft",
    publishedAt: undefined,
    publishedBy: undefined,
    version: document.version + 1,
    updatedAt: now,
    updatedBy: actor
  };
}
