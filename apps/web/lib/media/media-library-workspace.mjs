import { createMediaDraft, updateMediaDraft, MEDIA_LIBRARY_MAX_ITEMS } from "./media-library-model.mjs";

export const MEDIA_WORKSPACE_STORAGE_KEY = "qamariya.media-library.workspace.v1";
export const MEDIA_WORKSPACE_MAX_BYTES = 128 * 1024;

function validDimensions(value) {
  return value === null || (value && Number.isSafeInteger(value.width) && Number.isSafeInteger(value.height) &&
    value.width >= 1 && value.height >= 1 && value.width <= 12000 && value.height <= 12000);
}

function validPortableId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 180 &&
    !/[\x00-\x1f\x7f]/.test(value);
}

function validPortableFileName(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 255 &&
    value !== "." && value !== ".." && !/[\x00-\x1f\x7f/\\]/.test(value);
}

/** Metadata-only snapshot: browser File objects and object URLs are intentionally excluded. */
export function createMediaWorkspaceSnapshot(items, savedAt = new Date().toISOString()) {
  if (!Array.isArray(items) || items.length > MEDIA_LIBRARY_MAX_ITEMS) throw new TypeError("The media workspace item limit was exceeded.");
  if (typeof savedAt !== "string" || !Number.isFinite(Date.parse(savedAt))) throw new TypeError("A valid save timestamp is required.");
  const ids = new Set();
  const assets = items.map((item) => {
    if (!item || !validPortableId(item.id) || ids.has(item.id) ||
        !validPortableFileName(item.name) ||
        typeof item.mimeType !== "string" || item.mimeType.length > 100 || /[\x00-\x1f\x7f]/.test(item.mimeType) ||
        typeof item.sizeBytes !== "number" || !Number.isSafeInteger(item.sizeBytes) || item.sizeBytes < 0 ||
        typeof item.lastModified !== "number" || !Number.isSafeInteger(item.lastModified) || item.lastModified < 0 ||
        typeof item.title !== "string" || item.title.length > 120 ||
        typeof item.altText !== "string" || item.altText.length > 300 || (item.folder !== undefined && (typeof item.folder !== "string" || !item.folder.trim() || item.folder.length > 60)) || (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.length > 12 || item.tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.length > 32) || new Set(item.tags.map((tag) => tag.trim().normalize("NFKC").normalize("NFC").toLowerCase())).size !== item.tags.length)) || !validDimensions(item.dimensions)) {
      throw new TypeError("The media workspace contains invalid asset metadata.");
    }
    ids.add(item.id);
    return {
      id: item.id, name: item.name, mimeType: item.mimeType, sizeBytes: item.sizeBytes,
      lastModified: item.lastModified, title: item.title, altText: item.altText,
      folder: item.folder || "Unsorted", tags: item.tags ? [...item.tags] : [],
      dimensions: item.dimensions ? { width: item.dimensions.width, height: item.dimensions.height } : null
    };
  });
  const snapshot = { schemaVersion: 1, savedAt, count: assets.length, assets };
  if (BufferlessByteLength(JSON.stringify(snapshot)) > MEDIA_WORKSPACE_MAX_BYTES) throw new TypeError("The media workspace backup is too large.");
  return snapshot;
}

function BufferlessByteLength(value) {
  return new TextEncoder().encode(value).length;
}

/** Rebuild validated metadata drafts. Original file bytes cannot be recovered from browser storage. */
export function restoreMediaWorkspaceSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot) ||
      snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.assets) ||
      snapshot.count !== snapshot.assets.length || snapshot.assets.length > MEDIA_LIBRARY_MAX_ITEMS) {
    throw new TypeError("The media workspace backup format is invalid.");
  }
  if (typeof snapshot.savedAt !== "string" || !Number.isFinite(Date.parse(snapshot.savedAt))) throw new TypeError("The media workspace backup timestamp is invalid.");
  const ids = new Set();
  return snapshot.assets.map((item) => {
    if (!item || !validPortableId(item.id) || ids.has(item.id) ||
        !validPortableFileName(item.name) ||
        typeof item.mimeType !== "string" || item.mimeType.length > 100 || /[\x00-\x1f\x7f]/.test(item.mimeType) ||
        !Number.isSafeInteger(item.sizeBytes) || item.sizeBytes < 0 ||
        !Number.isSafeInteger(item.lastModified) || item.lastModified < 0 ||
        typeof item.title !== "string" || item.title.length > 120 ||
        typeof item.altText !== "string" || item.altText.length > 300 || (item.folder !== undefined && (typeof item.folder !== "string" || !item.folder.trim() || item.folder.length > 60)) || (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.length > 12 || item.tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.length > 32) || new Set(item.tags.map((tag) => tag.trim().normalize("NFKC").normalize("NFC").toLowerCase())).size !== item.tags.length)) || !validDimensions(item.dimensions)) {
      throw new TypeError("The media workspace backup contains invalid asset metadata.");
    }
    ids.add(item.id);
    const draft = createMediaDraft({ name: item.name, type: item.mimeType, size: item.sizeBytes, lastModified: item.lastModified }, item.id);
    try {
      return updateMediaDraft([draft], item.id, { title: item.title, altText: item.altText, folder: item.folder || "Unsorted", tags: item.tags || [], dimensions: item.dimensions })[0];
    } catch (error) {
      throw new TypeError("The media workspace backup contains invalid asset metadata.", { cause: error });
    }
  });
}

export function parseMediaWorkspaceBackup(text) {
  if (typeof text !== "string" || BufferlessByteLength(text) > MEDIA_WORKSPACE_MAX_BYTES) throw new TypeError("The media workspace backup is too large or invalid.");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new TypeError("The media workspace backup is not valid JSON."); }
  return restoreMediaWorkspaceSnapshot(parsed);
}


/** Merge a portable metadata backup without discarding the current local queue.
 * Identical records (same filename, byte size and modification time) are skipped.
 * Conflicting IDs are remapped; the combined workspace remains within its item cap.
 */
export function mergeMediaWorkspaceBackup(currentItems, backupText) {
  if (!Array.isArray(currentItems) || currentItems.length > MEDIA_LIBRARY_MAX_ITEMS) {
    throw new TypeError("The current media workspace is invalid.");
  }
  // Validate the existing queue before using its identifiers or metadata as merge keys.
  createMediaWorkspaceSnapshot(currentItems);
  const imported = parseMediaWorkspaceBackup(backupText);
  const merged = [...currentItems];
  const ids = new Set(merged.map((item) => item.id));
  const fingerprint = (item) => JSON.stringify([item.name, item.mimeType, item.sizeBytes, item.lastModified]);
  const fingerprints = new Set(merged.map(fingerprint));
  let skippedDuplicates = 0;
  for (let index = 0; index < imported.length; index += 1) {
    const item = imported[index];
    const itemFingerprint = fingerprint(item);
    if (fingerprints.has(itemFingerprint)) { skippedDuplicates += 1; continue; }
    if (merged.length >= MEDIA_LIBRARY_MAX_ITEMS) {
      throw new RangeError(`Merging this backup would exceed the ${MEDIA_LIBRARY_MAX_ITEMS}-item workspace limit.`);
    }
    let id = item.id;
    if (ids.has(id)) {
      const base = `import-${index + 1}-${id}`.slice(0, 180);
      id = base;
      let suffix = 2;
      while (ids.has(id)) id = `${base.slice(0, 170)}-${suffix++}`;
    }
    const copy = Object.freeze({ ...item, id, previewUrl: null, previewFailed: false });
    merged.push(copy);
    ids.add(id);
    fingerprints.add(itemFingerprint);
  }
  return Object.freeze({ items: merged, importedCount: imported.length - skippedDuplicates, skippedDuplicates });
}
