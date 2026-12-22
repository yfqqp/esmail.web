import { createMediaDraft, updateMediaDraft, MEDIA_LIBRARY_MAX_ITEMS } from "./media-library-model.mjs";

export const MEDIA_WORKSPACE_STORAGE_KEY = "qamariya.media-library.workspace.v1";
export const MEDIA_WORKSPACE_MAX_BYTES = 128 * 1024;

function validDimensions(value) {
  return value === null || (value && Number.isSafeInteger(value.width) && Number.isSafeInteger(value.height) &&
    value.width >= 1 && value.height >= 1 && value.width <= 12000 && value.height <= 12000);
}

/** Metadata-only snapshot: browser File objects and object URLs are intentionally excluded. */
export function createMediaWorkspaceSnapshot(items, savedAt = new Date().toISOString()) {
  if (!Array.isArray(items) || items.length > MEDIA_LIBRARY_MAX_ITEMS) throw new TypeError("The media workspace item limit was exceeded.");
  if (typeof savedAt !== "string" || !Number.isFinite(Date.parse(savedAt))) throw new TypeError("A valid save timestamp is required.");
  const ids = new Set();
  const assets = items.map((item) => {
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.name !== "string" || !item.name || item.name.length > 255 ||
        typeof item.mimeType !== "string" || item.mimeType.length > 100 ||
        typeof item.sizeBytes !== "number" || !Number.isSafeInteger(item.sizeBytes) || item.sizeBytes < 0 ||
        typeof item.lastModified !== "number" || !Number.isFinite(item.lastModified) || item.lastModified < 0 ||
        typeof item.title !== "string" || item.title.length > 120 ||
        typeof item.altText !== "string" || item.altText.length > 300 || (item.folder !== undefined && (typeof item.folder !== "string" || !item.folder.trim() || item.folder.length > 60)) || (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.length > 12 || item.tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.length > 32) || new Set(item.tags.map((tag) => tag.trim().toLocaleLowerCase())).size !== item.tags.length)) || !validDimensions(item.dimensions)) {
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
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.name !== "string" || !item.name || item.name.length > 255 ||
        typeof item.mimeType !== "string" || item.mimeType.length > 100 ||
        !Number.isSafeInteger(item.sizeBytes) || item.sizeBytes < 0 ||
        !Number.isFinite(item.lastModified) || item.lastModified < 0 ||
        typeof item.title !== "string" || item.title.length > 120 ||
        typeof item.altText !== "string" || item.altText.length > 300 || (item.folder !== undefined && (typeof item.folder !== "string" || !item.folder.trim() || item.folder.length > 60)) || (item.tags !== undefined && (!Array.isArray(item.tags) || item.tags.length > 12 || item.tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.length > 32) || new Set(item.tags.map((tag) => tag.trim().toLocaleLowerCase())).size !== item.tags.length)) || !validDimensions(item.dimensions)) {
      throw new TypeError("The media workspace backup contains invalid asset metadata.");
    }
    ids.add(item.id);
    const draft = createMediaDraft({ name: item.name, type: item.mimeType, size: item.sizeBytes, lastModified: item.lastModified }, item.id);
    return updateMediaDraft([draft], item.id, { title: item.title, altText: item.altText, folder: item.folder || "Unsorted", tags: item.tags || [], dimensions: item.dimensions })[0];
  });
}

export function parseMediaWorkspaceBackup(text) {
  if (typeof text !== "string" || BufferlessByteLength(text) > MEDIA_WORKSPACE_MAX_BYTES) throw new TypeError("The media workspace backup is too large or invalid.");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new TypeError("The media workspace backup is not valid JSON."); }
  return restoreMediaWorkspaceSnapshot(parsed);
}
