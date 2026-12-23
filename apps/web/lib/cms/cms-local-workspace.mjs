import { validateContentDocument } from "./content-schema.mjs";

export const CMS_LOCAL_WORKSPACE_KEY = "qamariya:cms-workspace:v1";
export const CMS_LOCAL_WORKSPACE_SCHEMA = 1;
export const CMS_LOCAL_WORKSPACE_LIMITS = Object.freeze({
  maxBytes: 5_000_000,
  maxDocuments: 500,
  maxEvents: 50,
  maxVersionsPerDocument: 10
});

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const clone = (value) => structuredClone(value);
const utf8ByteLength = (value) => new TextEncoder().encode(value).byteLength;

function assertWorkspace(workspace) {
  if (!isRecord(workspace)) throw new TypeError("CMS workspace must be an object.");
  const { documents, selectedId, events, versionHistory } = workspace;
  const limits = CMS_LOCAL_WORKSPACE_LIMITS;
  if (!Array.isArray(documents) || documents.length > limits.maxDocuments) {
    throw new RangeError("CMS workspace must contain no more than 500 documents.");
  }
  const ids = new Set();
  const slugs = new Set();
  for (const [index, document] of documents.entries()) {
    const errors = validateContentDocument(document);
    if (errors.length) {
      const error = new TypeError("CMS document " + index + " failed validation: " + errors.map((item) => item.path + " " + item.code).join(", "));
      error.code = "CMS_WORKSPACE_INVALID_DOCUMENT";
      throw error;
    }
    if (ids.has(document.id)) throw new TypeError("CMS document identifiers must be unique.");
    if (slugs.has(document.slug)) throw new TypeError("CMS document slugs must be unique.");
    ids.add(document.id);
    slugs.add(document.slug);
  }
  if (selectedId !== null && (typeof selectedId !== "string" || !ids.has(selectedId))) {
    throw new TypeError("Selected CMS document must exist in the workspace.");
  }
  if (!Array.isArray(events) || events.length > limits.maxEvents ||
      events.some((event) => typeof event !== "string" || event.length > 500)) {
    throw new TypeError("CMS activity must contain at most 50 short text entries.");
  }
  if (!isRecord(versionHistory) || Object.keys(versionHistory).some((id) => !ids.has(id))) {
    throw new TypeError("CMS version history must belong to existing documents.");
  }
  for (const [id, snapshots] of Object.entries(versionHistory)) {
    if (!Array.isArray(snapshots) || snapshots.length > limits.maxVersionsPerDocument) {
      throw new RangeError("Each document may keep at most 10 local history snapshots.");
    }
    for (const snapshot of snapshots) {
      if (snapshot?.id !== id || validateContentDocument(snapshot).length) {
        throw new TypeError("CMS history contains an invalid or mismatched snapshot.");
      }
    }
  }
  return clone({ documents, selectedId, events, versionHistory });
}

function serializeEnvelope(workspace, savedAt) {
  if (typeof savedAt !== "string" || Number.isNaN(Date.parse(savedAt))) {
    throw new TypeError("A valid CMS workspace timestamp is required.");
  }
  const envelope = {
    schemaVersion: CMS_LOCAL_WORKSPACE_SCHEMA,
    savedAt,
    workspace: assertWorkspace(workspace)
  };
  const serialized = JSON.stringify(envelope);
  if (utf8ByteLength(serialized) > CMS_LOCAL_WORKSPACE_LIMITS.maxBytes) {
    throw new RangeError("CMS workspace exceeds the 5 MB local backup limit.");
  }
  return serialized;
}

function parseEnvelope(serialized) {
  if (typeof serialized !== "string" || !serialized.trim() ||
      utf8ByteLength(serialized) > CMS_LOCAL_WORKSPACE_LIMITS.maxBytes) {
    throw new RangeError("CMS workspace backup is empty or exceeds 5 MB.");
  }
  let envelope;
  try {
    envelope = JSON.parse(serialized);
  } catch {
    throw new SyntaxError("CMS workspace backup is not valid JSON.");
  }
  if (!isRecord(envelope) || envelope.schemaVersion !== CMS_LOCAL_WORKSPACE_SCHEMA ||
      typeof envelope.savedAt !== "string" || Number.isNaN(Date.parse(envelope.savedAt)) ||
      !Object.hasOwn(envelope, "workspace")) {
    throw new TypeError("CMS workspace backup version or envelope is unsupported.");
  }
  return Object.freeze({
    savedAt: envelope.savedAt,
    workspace: assertWorkspace(envelope.workspace)
  });
}

export function serializeCmsWorkspaceBackup(workspace, savedAt = new Date().toISOString()) {
  return serializeEnvelope(workspace, savedAt);
}

export function parseCmsWorkspaceBackup(serialized) {
  return parseEnvelope(serialized);
}

export function readCmsLocalWorkspace(storage, key = CMS_LOCAL_WORKSPACE_KEY) {
  if (!storage || typeof storage.getItem !== "function" || typeof key !== "string" || !key.trim()) {
    throw new TypeError("A storage adapter and workspace key are required.");
  }
  const serialized = storage.getItem(key);
  return serialized === null ? null : parseEnvelope(serialized);
}

export function writeCmsLocalWorkspace(storage, workspace, key = CMS_LOCAL_WORKSPACE_KEY, savedAt = new Date().toISOString()) {
  if (!storage || typeof storage.setItem !== "function" || typeof key !== "string" || !key.trim()) {
    throw new TypeError("A storage adapter and workspace key are required.");
  }
  const serialized = serializeEnvelope(workspace, savedAt);
  storage.setItem(key, serialized);
  return Object.freeze({ savedAt, bytes: utf8ByteLength(serialized) });
}


/**
 * Merge a validated local CMS backup without replacing current workspace data.
 * Existing IDs or slugs are never overwritten; imported records become drafts.
 */
export function mergeCmsWorkspaceBackup(currentWorkspace, backupText, savedAt = new Date().toISOString()) {
  const current = assertWorkspace(currentWorkspace);
  const incoming = parseEnvelope(backupText).workspace;
  if (typeof savedAt !== "string" || Number.isNaN(Date.parse(savedAt))) {
    throw new TypeError("A valid CMS workspace timestamp is required.");
  }
  const documents = [...current.documents];
  const ids = new Set(documents.map((item) => item.id));
  const slugs = new Set(documents.map((item) => item.slug));
  const versionHistory = clone(current.versionHistory);
  let importedCount = 0;
  let skippedDuplicates = 0;
  const uniqueId = (original, index) => {
    const base = ("import-" + index + "-" + original).replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 112);
    let candidate = base || ("import-" + index);
    let suffix = 2;
    while (ids.has(candidate)) candidate = base.slice(0, 120 - String(suffix).length) + "-" + suffix++;
    return candidate;
  };
  const uniqueSlug = (original, id) => {
    const base = original.slice(0, 108).replace(/-+$/g, "") || "imported";
    let candidate = base + "-import-" + id.slice(-8).toLowerCase().replace(/[^a-z0-9-]/g, "");
    let suffix = 2;
    while (slugs.has(candidate)) candidate = base.slice(0, 115 - String(suffix).length) + "-" + suffix++;
    return candidate;
  };
  for (const [index, source] of incoming.documents.entries()) {
    if (documents.some((existing) => existing.id === source.id && existing.slug === source.slug)) {
      skippedDuplicates += 1;
      continue;
    }
    const id = ids.has(source.id) ? uniqueId(source.id, index) : source.id;
    const slug = slugs.has(source.slug) ? uniqueSlug(source.slug, id) : source.slug;
    documents.push({
      ...clone(source), id, slug, status: "draft", version: 1,
      publishedAt: undefined, publishedBy: undefined,
      updatedAt: savedAt, updatedBy: "local-backup-merge"
    });
    ids.add(id);
    slugs.add(slug);
    const snapshots = incoming.versionHistory[source.id] ?? [];
    versionHistory[id] = snapshots.map((snapshot) => ({ ...clone(snapshot), id }));
    importedCount += 1;
  }
  if (documents.length > CMS_LOCAL_WORKSPACE_LIMITS.maxDocuments) {
    throw new RangeError("Merged CMS workspace exceeds the 500 document limit.");
  }
  const mergeAudit = importedCount > 0
    ? [`Backup merge: ${importedCount} imported, ${skippedDuplicates} duplicates skipped`]
    : [];
  const availableIncomingEvents = Math.max(
    0,
    CMS_LOCAL_WORKSPACE_LIMITS.maxEvents - current.events.length - mergeAudit.length
  );
  const events = [
    ...mergeAudit,
    ...incoming.events.slice(0, availableIncomingEvents),
    ...current.events
  ].slice(0, CMS_LOCAL_WORKSPACE_LIMITS.maxEvents);
  const workspace = assertWorkspace({ documents, selectedId: current.selectedId, events, versionHistory });
  const serialized = serializeEnvelope(workspace, savedAt);
  return Object.freeze({ workspace, importedCount, skippedDuplicates, bytes: utf8ByteLength(serialized), savedAt });
}
