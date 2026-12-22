const LOCALES = Object.freeze(["ar", "en", "ru"]);
const STATUSES = Object.freeze(["draft", "review", "published", "archived"]);
const CONTENT_TYPES = Object.freeze(["page", "project", "experience", "achievement", "article"]);

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isNonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
const isSlug = (value) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isSafeUrl = (value) => {
  if (typeof value !== "string" || value.trim() === "") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\\\");
  }
};

function add(errors, path, code, message) {
  errors.push({ path, code, message });
}

export function validateLocalizedContent(value, { requireAllLocales = false } = {}) {
  const errors = [];
  if (!isRecord(value)) return [{ path: "", code: "invalid_type", message: "Localized content must be an object." }];

  for (const locale of LOCALES) {
    const entry = value[locale];
    if (entry === undefined && !requireAllLocales) continue;
    if (!isRecord(entry)) {
      add(errors, locale, "missing_translation", "Translation must be an object.");
      continue;
    }
    for (const field of ["title", "summary", "body"]) {
      if (!isNonEmpty(entry[field])) add(errors, `${locale}.${field}`, "required", `${field} is required.`);
    }
    if (entry.title?.length > 90) add(errors, `${locale}.title`, "too_long", "Title must be 90 characters or fewer.");
    if (entry.summary?.length > 180) add(errors, `${locale}.summary`, "too_long", "Summary must be 180 characters or fewer.");
    if (entry.seoTitle !== undefined && (typeof entry.seoTitle !== "string" || entry.seoTitle.length > 60)) {
      add(errors, `${locale}.seoTitle`, "invalid_seo_title", "SEO title must be a string of at most 60 characters.");
    }
    if (entry.seoDescription !== undefined && (typeof entry.seoDescription !== "string" || entry.seoDescription.length > 160)) {
      add(errors, `${locale}.seoDescription`, "invalid_seo_description", "SEO description must be a string of at most 160 characters.");
    }
  }

  for (const locale of Object.keys(value)) {
    if (!LOCALES.includes(locale)) add(errors, locale, "unsupported_locale", "Only ar, en and ru are supported.");
  }
  return errors;
}

export function validateContentDocument(value, { requireAllLocales = false } = {}) {
  const errors = [];
  if (!isRecord(value)) return [{ path: "", code: "invalid_type", message: "Content document must be an object." }];

  if (!isNonEmpty(value.id)) add(errors, "id", "required", "A stable content id is required.");
  if (!CONTENT_TYPES.includes(value.type)) add(errors, "type", "invalid_type", "Unsupported content type.");
  if (!isSlug(value.slug)) add(errors, "slug", "invalid_slug", "Slug must use lowercase letters, numbers and single hyphens.");
  if (!STATUSES.includes(value.status)) add(errors, "status", "invalid_status", "Unsupported publishing status.");
  if (!Number.isInteger(value.version) || value.version < 1) add(errors, "version", "invalid_version", "Version must be a positive integer.");
  if (!isNonEmpty(value.updatedAt) || Number.isNaN(Date.parse(value.updatedAt))) add(errors, "updatedAt", "invalid_date", "A valid ISO date is required.");
  if (!isNonEmpty(value.updatedBy)) add(errors, "updatedBy", "required", "An editor identifier is required.");

  errors.push(...validateLocalizedContent(value.translations, { requireAllLocales }));

  if (value.coverImage !== undefined) {
    if (!isRecord(value.coverImage) || !isSafeUrl(value.coverImage.url)) {
      add(errors, "coverImage.url", "invalid_asset_url", "Cover image must use a safe HTTP(S) or same-origin URL.");
    } else if (!isNonEmpty(value.coverImage.alt)) {
      add(errors, "coverImage.alt", "missing_alt", "Every content image needs descriptive alternative text.");
    }
  }

  if (value.status === "published") {
    if (!isNonEmpty(value.publishedAt) || Number.isNaN(Date.parse(value.publishedAt))) {
      add(errors, "publishedAt", "publish_date_required", "Published content requires a valid publication date.");
    }
    if (!isNonEmpty(value.publishedBy)) add(errors, "publishedBy", "publisher_required", "Published content requires a publisher identifier.");
    if (!requireAllLocales) {
      // Publishing is intentionally stricter than saving a draft.
      errors.push(...validateLocalizedContent(value.translations, { requireAllLocales: true }));
    }
  }

  if (value.tags !== undefined && (!Array.isArray(value.tags) || value.tags.some((tag) => !isNonEmpty(tag)))) {
    add(errors, "tags", "invalid_tags", "Tags must be an array of non-empty strings.");
  }

  return errors;
}

export function validatePublishTransition(document, actor) {
  const errors = validateContentDocument({ ...document, status: "published", publishedAt: document.publishedAt ?? new Date().toISOString(), publishedBy: actor }, { requireAllLocales: true });
  if (!isNonEmpty(actor)) add(errors, "actor", "actor_required", "A verified editor is required to publish.");
  return errors;
}

export const cmsContentConstants = Object.freeze({ LOCALES, STATUSES, CONTENT_TYPES });
