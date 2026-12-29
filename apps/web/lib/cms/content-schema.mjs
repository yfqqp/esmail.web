const LOCALES = Object.freeze(["ar", "en", "ru"]);
const STATUSES = Object.freeze(["draft", "review", "published", "archived"]);
const CONTENT_TYPES = Object.freeze(["page", "project", "experience", "achievement", "article"]);
const DOCUMENT_FIELDS = new Set(["id", "type", "slug", "status", "version", "translations", "coverImage", "tags", "publishedAt", "publishedBy", "updatedAt", "updatedBy"]);
const TRANSLATION_FIELDS = new Set(["title", "summary", "body", "seoTitle", "seoDescription"]);
const ASSET_FIELDS = new Set(["url", "alt", "width", "height", "mimeType", "assetId"]);
const IMAGE_MIME_TYPES = new Set(["image/avif", "image/jpeg", "image/png", "image/webp"]);

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isNonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
const isSlug = (value) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

const isSafeUrl = (value) => {
  if (typeof value !== "string" || value.length > 2048 || value.trim() !== value || /[\s\u0000-\u001f\u007f\\]/.test(value)) return false;
  if (value.startsWith("//")) return false;

  if (value.startsWith("/")) {
    if (value.startsWith("//") || /%(?:2f|5c)/i.test(value)) return false;
    try {
      const decoded = decodeURIComponent(value);
      return !decoded.split("/").some((segment) => segment === "." || segment === ".." || segment.includes("\\\\"));
    } catch {
      return false;
    }
  }

  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
};

function add(errors, path, code, message) {
  errors.push({ path, code, message });
}

function rejectUnknownFields(value, allowed, path, errors) {
  for (const field of Object.keys(value)) {
    if (!allowed.has(field)) add(errors, path ? path + "." + field : field, "unknown_field", "This field is not supported.");
  }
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
    rejectUnknownFields(entry, TRANSLATION_FIELDS, locale, errors);
    for (const field of ["title", "summary", "body"]) {
      if (requireAllLocales && !isNonEmpty(entry[field])) {
        add(errors, locale + "." + field, "required", field + " is required.");
      } else if (entry[field] !== undefined && typeof entry[field] !== "string") {
        add(errors, locale + "." + field, "invalid_type", field + " must be text.");
      }
    }
    if (typeof entry.title === "string" && entry.title.length > 90) add(errors, locale + ".title", "too_long", "Title must be 90 characters or fewer.");
    if (typeof entry.summary === "string" && entry.summary.length > 180) add(errors, locale + ".summary", "too_long", "Summary must be 180 characters or fewer.");
    if (typeof entry.body === "string" && entry.body.length > 20000) add(errors, locale + ".body", "too_long", "Body must be 20,000 characters or fewer.");
    if (entry.seoTitle !== undefined && (typeof entry.seoTitle !== "string" || entry.seoTitle.length > 60)) {
      add(errors, locale + ".seoTitle", "invalid_seo_title", "SEO title must be a string of at most 60 characters.");
    }
    if (entry.seoDescription !== undefined && (typeof entry.seoDescription !== "string" || entry.seoDescription.length > 160)) {
      add(errors, locale + ".seoDescription", "invalid_seo_description", "SEO description must be a string of at most 160 characters.");
    }
  }

  const supportedLocales = Object.keys(value).filter((locale) => LOCALES.includes(locale));
  if (requireAllLocales && supportedLocales.length === 0) add(errors, "", "missing_translation", "At least one supported locale translation is required.");
  for (const locale of Object.keys(value)) {
    if (!LOCALES.includes(locale)) add(errors, locale, "unsupported_locale", "Only ar, en and ru are supported.");
  }
  return errors;
}

export function validateContentDocument(value, { requireAllLocales = false } = {}) {
  const errors = [];
  if (!isRecord(value)) return [{ path: "", code: "invalid_type", message: "Content document must be an object." }];
  rejectUnknownFields(value, DOCUMENT_FIELDS, "", errors);

  if (!isNonEmpty(value.id) || value.id.length > 128) add(errors, "id", "required", "A stable content id of at most 128 characters is required.");
  if (!CONTENT_TYPES.includes(value.type)) add(errors, "type", "invalid_type", "Unsupported content type.");
  if (!isSlug(value.slug) || value.slug.length > 120) add(errors, "slug", "invalid_slug", "Slug must use lowercase letters, numbers and single hyphens (maximum 120 characters).");
  if (!STATUSES.includes(value.status)) add(errors, "status", "invalid_status", "Unsupported publishing status.");
  if (!Number.isInteger(value.version) || value.version < 1) add(errors, "version", "invalid_version", "Version must be a positive integer.");
  if (!isNonEmpty(value.updatedAt) || Number.isNaN(Date.parse(value.updatedAt))) add(errors, "updatedAt", "invalid_date", "A valid ISO date is required.");
  if (!isNonEmpty(value.updatedBy) || value.updatedBy.length > 128) add(errors, "updatedBy", "required", "An editor identifier of at most 128 characters is required.");

  const mustHaveAllLocales = requireAllLocales || value.status === "published";
  errors.push(...validateLocalizedContent(value.translations, { requireAllLocales: mustHaveAllLocales }));

  if (value.coverImage !== undefined) {
    if (!isRecord(value.coverImage)) {
      add(errors, "coverImage", "invalid_asset", "Cover image metadata must be an object.");
    } else {
      rejectUnknownFields(value.coverImage, ASSET_FIELDS, "coverImage", errors);
      if (value.coverImage.assetId !== undefined && (typeof value.coverImage.assetId !== "string" || !/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value.coverImage.assetId))) {
        add(errors, "coverImage.assetId", "invalid_asset_id", "Asset identity must be a verified Cloudinary public ID.");
      }
      if (value.coverImage.assetId !== undefined && (typeof value.coverImage.assetId !== "string" || !/^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value.coverImage.assetId))) {\n        add(errors, "coverImage.assetId", "invalid_asset_id", "Asset identity must be a verified Cloudinary public ID.");\n      }\n      if (!isSafeUrl(value.coverImage.url)) {
        add(errors, "coverImage.url", "invalid_asset_url", "Cover image must use a safe HTTP(S) or same-origin URL without credentials.");
      }
      if (!isNonEmpty(value.coverImage.alt) || value.coverImage.alt.length > 300) {
        add(errors, "coverImage.alt", "missing_alt", "Every content image needs alternative text of at most 300 characters.");
      }
      for (const dimension of ["width", "height"]) {
        if (value.coverImage[dimension] !== undefined && (!Number.isInteger(value.coverImage[dimension]) || value.coverImage[dimension] < 1 || value.coverImage[dimension] > 20000)) {
          add(errors, "coverImage." + dimension, "invalid_dimension", "Image dimensions must be positive integers no greater than 20,000.");
        }
      }
      if (value.coverImage.mimeType !== undefined && !IMAGE_MIME_TYPES.has(value.coverImage.mimeType)) {
        add(errors, "coverImage.mimeType", "invalid_mime_type", "Only AVIF, JPEG, PNG and WebP image assets are supported.");
      }
    }
  }

  if (value.status === "published") {
    if (!isNonEmpty(value.publishedAt) || Number.isNaN(Date.parse(value.publishedAt))) {
      add(errors, "publishedAt", "publish_date_required", "Published content requires a valid publication date.");
    }
    if (!isNonEmpty(value.publishedBy)) add(errors, "publishedBy", "publisher_required", "Published content requires a publisher identifier.");
  }

  if (value.tags !== undefined) {
    if (!Array.isArray(value.tags) || value.tags.length > 30 || value.tags.some((tag) => !isNonEmpty(tag) || tag.length > 40)) {
      add(errors, "tags", "invalid_tags", "Tags must contain at most 30 non-empty strings of at most 40 characters.");
    } else if (new Set(value.tags.map((tag) => tag.toLowerCase())).size !== value.tags.length) {
      add(errors, "tags", "duplicate_tags", "Tags must be unique, ignoring letter case.");
    }
  }

  return errors;
}

export function validatePublishTransition(document, actor) {
  const errors = validateContentDocument({ ...document, status: "published", publishedAt: document.publishedAt ?? new Date().toISOString(), publishedBy: actor }, { requireAllLocales: true });
  if (!isNonEmpty(actor)) add(errors, "actor", "actor_required", "A verified editor is required to publish.");
  return errors;
}

export const cmsContentConstants = Object.freeze({ LOCALES, STATUSES, CONTENT_TYPES });
