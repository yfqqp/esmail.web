import { MEDIA_UPLOAD_MAX_BYTES, validateMediaUploadMetadata } from "./media-upload-policy.mjs";

export const MEDIA_LIBRARY_MAX_ITEMS = 24;
const EDITABLE_FIELDS = new Set(["title", "altText", "dimensions", "previewFailed", "folder", "tags"]);

function normalizeMediaLabel(value) {
  return value.trim().normalize("NFKC").normalize("NFC");
}

function mediaLabelKey(value) {
  return normalizeMediaLabel(value).toLowerCase();
}

function normalizeSearchText(value) {
  return String(value ?? "").normalize("NFKC").normalize("NFC").toLowerCase();
}

export function createMediaDraft(file, id, previewUrl = null) {
  if (!file || typeof file !== "object" || typeof file.name !== "string" || typeof id !== "string" || !id.trim()) {
    throw new TypeError("A file and stable non-empty draft ID are required.");
  }
  const validation = validateMediaUploadMetadata({ mimeType: file.type, sizeBytes: file.size });
  return Object.freeze({
    id,
    name: file.name,
    mimeType: typeof file.type === "string" ? file.type : "",
    sizeBytes: Number.isSafeInteger(file.size) && file.size >= 0 ? file.size : 0,
    lastModified: Number.isFinite(file.lastModified) ? file.lastModified : 0,
    title: file.name.replace(/\.[^.]+$/, "").slice(0, 120),
    altText: "",
    folder: "Unsorted",
    tags: [],
    valid: validation.valid,
    reason: validation.valid ? null : validation.reason,
    previewUrl: validation.valid && typeof previewUrl === "string" ? previewUrl : null,
    dimensions: null,
    previewFailed: false
  });
}

export function mergeMediaTags(existing, additions) {
  if (!Array.isArray(existing) || !Array.isArray(additions)) throw new TypeError("Existing and additional media tags must be arrays.");
  const merged = [];
  const seen = new Set();
  for (const raw of [...existing, ...additions]) {
    if (typeof raw !== "string") throw new TypeError("Media tags must be strings of 32 characters or fewer.");
    const tag = normalizeMediaLabel(raw);
    if (tag.length > 32) throw new TypeError("Media tags must be strings of 32 characters or fewer.");
    const key = mediaLabelKey(tag);
    if (!tag || seen.has(key) || merged.length >= 12) continue;
    seen.add(key);
    merged.push(tag);
  }
  return Object.freeze(merged);
}

export function updateMediaDraft(items, id, patch) {
  if (!Array.isArray(items) || typeof id !== "string" || !patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new TypeError("A media draft list, ID and patch are required.");
  }
  const keys = Object.keys(patch);
  if (keys.some((key) => !EDITABLE_FIELDS.has(key))) throw new TypeError("The media draft patch contains a protected field.");
  if ("title" in patch && (typeof patch.title !== "string" || patch.title.length > 120)) throw new TypeError("Media title must be a string up to 120 characters.");
  if ("altText" in patch && (typeof patch.altText !== "string" || patch.altText.length > 300)) throw new TypeError("Alternative text must be a string up to 300 characters.");
  if ("folder" in patch && (typeof patch.folder !== "string" || !normalizeMediaLabel(patch.folder) || normalizeMediaLabel(patch.folder).length > 60)) throw new TypeError("Media folder must be a non-empty name up to 60 characters.");
  if ("tags" in patch && (!Array.isArray(patch.tags) || patch.tags.length > 12 || patch.tags.some((tag) => typeof tag !== "string" || !normalizeMediaLabel(tag) || normalizeMediaLabel(tag).length > 32) || new Set(patch.tags.map(mediaLabelKey)).size !== patch.tags.length)) throw new TypeError("Media tags must be up to 12 unique names of 32 characters or fewer.");
  if ("previewFailed" in patch && typeof patch.previewFailed !== "boolean") throw new TypeError("Preview failure state must be boolean.");
  if ("dimensions" in patch && patch.dimensions !== null && (!patch.dimensions || !Number.isSafeInteger(patch.dimensions.width) || !Number.isSafeInteger(patch.dimensions.height) || patch.dimensions.width < 1 || patch.dimensions.height < 1)) {
    throw new TypeError("Image dimensions must be positive safe integers.");
  }
  const normalizedPatch = { ...patch };
  if ("folder" in normalizedPatch) normalizedPatch.folder = normalizeMediaLabel(normalizedPatch.folder);
  if ("tags" in normalizedPatch) normalizedPatch.tags = normalizedPatch.tags.map(normalizeMediaLabel);
  return items.map((item) => item.id === id ? Object.freeze({ ...item, ...normalizedPatch }) : item);
}

export function removeMediaDraft(items, id) {
  if (!Array.isArray(items)) throw new TypeError("Media drafts must be an array.");
  return items.filter((item) => item.id !== id);
}

export function filterMediaDrafts(items, options = {}) {
  if (!Array.isArray(items)) throw new TypeError("Media drafts must be an array.");
  const { query = "", filter = "all", sort = "newest" } = options;
  const normalizedQuery = normalizeSearchText(query).trim();
  const filtered = items.filter((item) => {
    const matchesQuery = !normalizedQuery || [item.name, item.title, item.altText, item.folder || "Unsorted", ...(item.tags || [])].some((value) => normalizeSearchText(value).includes(normalizedQuery));
    const matchesFilter = filter === "all" || (filter === "valid" ? item.valid : filter === "invalid" ? !item.valid : filter === "missing-alt" ? item.valid && !String(item.altText || "").trim() : false);
    return matchesQuery && matchesFilter;
  });
  return filtered.sort((a, b) => {
    if (sort === "oldest") return a.lastModified - b.lastModified || a.id.localeCompare(b.id);
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "largest") return b.sizeBytes - a.sizeBytes || a.name.localeCompare(b.name);
    return b.lastModified - a.lastModified || b.id.localeCompare(a.id);
  });
}

export function getMediaLibrarySummary(items) {
  if (!Array.isArray(items)) throw new TypeError("Media drafts must be an array.");
  return Object.freeze({
    count: items.length,
    validCount: items.filter((item) => item.valid).length,
    invalidCount: items.filter((item) => !item.valid).length,
    missingAltCount: items.filter((item) => item.valid && !String(item.altText || "").trim()).length,
    altTextCoverage: items.filter((item) => item.valid).length === 0 ? 100 : Math.round((items.filter((item) => item.valid && String(item.altText || "").trim()).length / items.filter((item) => item.valid).length) * 100),
    totalBytes: items.reduce((total, item) => total + item.sizeBytes, 0),
    maxItems: MEDIA_LIBRARY_MAX_ITEMS,
    maxBytesPerFile: MEDIA_UPLOAD_MAX_BYTES
  });
}


/** Build a portable metadata manifest without browser URLs, file bytes or secrets. */
export function createMediaMetadataManifest(items, exportedAt = new Date().toISOString()) {
  if (!Array.isArray(items)) throw new TypeError("Media drafts must be an array.");
  if (typeof exportedAt !== "string" || !Number.isFinite(Date.parse(exportedAt))) throw new TypeError("A valid export timestamp is required.");
  return Object.freeze({
    schemaVersion: 1,
    exportedAt,
    count: items.length,
    assets: items.map((item) => {
      if (!item || typeof item.id !== "string" || typeof item.name !== "string") throw new TypeError("Every media draft must have an ID and filename.");
      return Object.freeze({
        id: item.id,
        fileName: item.name,
        title: item.title,
        altText: item.altText,
        folder: item.folder || "Unsorted",
        tags: Array.isArray(item.tags) ? [...item.tags] : [],
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        lastModified: item.lastModified,
        valid: item.valid,
        reason: item.reason,
        dimensions: item.dimensions ? { width: item.dimensions.width, height: item.dimensions.height } : null,
        needsAltText: item.valid && !String(item.altText || "").trim()
      });
    })
  });
}
