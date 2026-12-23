import { parsePageDocument, serializePageDocument } from "./page-document.mjs";
import { readLocalDraft, writeLocalDraft } from "./local-draft-store.mjs";
import { pageDraftStorageKey, pageWorkspaceConstants, readPageWorkspace, writePageWorkspace } from "./page-workspace.mjs";

const BACKUP_KIND = "qamariya-editor-workspace";
const BACKUP_VERSION = 1;
const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const utf8Bytes = (value) => new TextEncoder().encode(value).byteLength;

function assertStorage(storage) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function" || typeof storage.removeItem !== "function") {
    throw new TypeError("A browser-compatible storage adapter is required.");
  }
}
function normalizeWorkspace(workspace) {
  if (!workspace || !Array.isArray(workspace.slugs) || workspace.slugs.length < 1 ||
      workspace.slugs.length > pageWorkspaceConstants.MAX_PAGES) {
    throw new RangeError("The backup must contain between 1 and 50 pages.");
  }
  const slugs = [];
  const seen = new Set();
  for (const slug of workspace.slugs) {
    if (typeof slug !== "string" || slug.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || seen.has(slug)) {
      throw new TypeError("The backup contains an invalid or duplicate page slug.");
    }
    seen.add(slug);
    slugs.push(slug);
  }
  if (!seen.has(workspace.activeSlug)) throw new TypeError("The active page must belong to the backup workspace.");
  return { schemaVersion: 1, slugs, activeSlug: workspace.activeSlug };
}
function normalizeDocument(slug, value) {
  const document = parsePageDocument(JSON.stringify(value));
  if (document.slug !== slug) throw new TypeError("A page document slug does not match its workspace entry.");
  return document;
}

/** Build a complete, validated export. The current in-memory document wins for the active page. */
export function createPageWorkspaceBackup(storage, workspace, activeDocument, savedAt = new Date().toISOString()) {
  assertStorage(storage);
  if (typeof savedAt !== "string" || Number.isNaN(Date.parse(savedAt))) throw new TypeError("A valid backup timestamp is required.");
  const normalizedWorkspace = normalizeWorkspace(workspace);
  const pages = normalizedWorkspace.slugs.map((slug) => {
    const document = slug === normalizedWorkspace.activeSlug
      ? normalizeDocument(slug, activeDocument)
      : readLocalDraft(storage, pageDraftStorageKey(slug))?.document;
    if (!document) throw new Error("The local draft for page /" + slug + " is missing; save or restore it before exporting the workspace.");
    return { slug, savedAt, document: normalizeDocument(slug, document) };
  });
  const backup = { kind: BACKUP_KIND, schemaVersion: BACKUP_VERSION, savedAt, workspace: normalizedWorkspace, pages };
  const serialized = JSON.stringify(backup, null, 2);
  if (utf8Bytes(serialized) > MAX_BACKUP_BYTES) throw new RangeError("The complete workspace backup exceeds the 5 MB export limit.");
  return serialized;
}

/** Parse and validate the entire backup before any browser storage is changed. */
export function parsePageWorkspaceBackup(serialized) {
  if (typeof serialized !== "string" || utf8Bytes(serialized) > MAX_BACKUP_BYTES) {
    throw new RangeError("Workspace backup files must not exceed 5 MB.");
  }
  let value;
  try { value = JSON.parse(serialized); } catch { throw new SyntaxError("Workspace backup is not valid JSON."); }
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.kind !== BACKUP_KIND || value.schemaVersion !== BACKUP_VERSION ||
      typeof value.savedAt !== "string" || Number.isNaN(Date.parse(value.savedAt)) ||
      !Array.isArray(value.pages)) {
    throw new TypeError("Unsupported QAMARIYA workspace backup format.");
  }
  const workspace = normalizeWorkspace(value.workspace);
  if (value.pages.length !== workspace.slugs.length) throw new TypeError("The backup must include exactly one draft for every page.");
  const seen = new Set();
  const pages = value.pages.map((entry) => {
    if (!entry || typeof entry !== "object" || typeof entry.slug !== "string" ||
        typeof entry.savedAt !== "string" || Number.isNaN(Date.parse(entry.savedAt)) ||
        seen.has(entry.slug) || !workspace.slugs.includes(entry.slug)) {
      throw new TypeError("The backup contains an invalid or duplicate page entry.");
    }
    seen.add(entry.slug);
    return { slug: entry.slug, savedAt: entry.savedAt, document: normalizeDocument(entry.slug, entry.document) };
  });
  if (seen.size !== workspace.slugs.length) throw new TypeError("The backup is missing one or more page drafts.");
  return { kind: BACKUP_KIND, schemaVersion: BACKUP_VERSION, savedAt: value.savedAt, workspace, pages };
}

/**
 * Replace the local workspace only after full preflight. Existing page drafts and
 * the workspace index are snapshotted and restored if any storage write fails.
 */
export function restorePageWorkspaceBackup(storage, input) {
  assertStorage(storage);
  const backup = typeof input === "string" ? parsePageWorkspaceBackup(input) : parsePageWorkspaceBackup(JSON.stringify(input));
  const previousWorkspace = readPageWorkspace(storage);
  const indexKey = pageWorkspaceConstants.STORAGE_KEY;
  const incomingKeys = backup.pages.map((page) => pageDraftStorageKey(page.slug));
  const previousKeys = (previousWorkspace?.slugs ?? []).map(pageDraftStorageKey);
  const touchedKeys = [...new Set([indexKey, ...incomingKeys, ...previousKeys])];
  const snapshot = new Map(touchedKeys.map((key) => [key, storage.getItem(key)]));
  try {
    for (const page of backup.pages) writeLocalDraft(storage, pageDraftStorageKey(page.slug), page.document, page.savedAt);
    writePageWorkspace(storage, backup.workspace);
    for (const slug of previousWorkspace?.slugs ?? []) {
      if (!backup.workspace.slugs.includes(slug)) storage.removeItem(pageDraftStorageKey(slug));
    }
  } catch (error) {
    for (const [key, value] of snapshot) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch { /* Best-effort rollback; surface the original storage failure. */ }
    }
    throw error;
  }
  return { workspace: backup.workspace, restoredPages: backup.pages.length };
}

export const pageWorkspaceBackupConstants = Object.freeze({
  BACKUP_KIND, BACKUP_VERSION, MAX_BACKUP_BYTES
});
