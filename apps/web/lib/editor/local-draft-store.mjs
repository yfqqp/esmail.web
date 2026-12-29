import { parsePageDocument, serializePageDocument } from "./page-document.mjs";

const MAX_DRAFT_BYTES = 1_000_000;
const ENVELOPE_VERSION = 1;
const EDITOR_DRAFT_KEY = /^qamariya:visual-editor:([a-z0-9]+(?:-[a-z0-9]+)*):v1$/;
const utf8ByteLength = (value) => new TextEncoder().encode(value).byteLength;

function isStorage(storage) {
  return storage && typeof storage.getItem === "function" && typeof storage.setItem === "function";
}

function assertDraftKey(key) {
  if (typeof key !== "string" || !key.trim() || key.length > 160 || /[\u0000-\u001f\u007f]/.test(key)) {
    throw new TypeError("A valid draft storage key is required.");
  }
}

function normalizeDraftForKey(document, key) {
  const normalized = parsePageDocument(serializePageDocument(document));
  const match = EDITOR_DRAFT_KEY.exec(key);
  if (match && normalized.slug !== match[1]) {
    throw new TypeError("The page draft slug must match its storage key.");
  }
  return normalized;
}

export function createLocalDraftEnvelope(document, savedAt = new Date().toISOString()) {
  if (typeof savedAt !== "string" || Number.isNaN(Date.parse(savedAt))) {
    throw new TypeError("A valid draft timestamp is required.");
  }
  const normalized = parsePageDocument(serializePageDocument(document));
  const envelope = { schemaVersion: ENVELOPE_VERSION, savedAt, document: normalized };
  const serialized = JSON.stringify(envelope);
  if (utf8ByteLength(serialized) > MAX_DRAFT_BYTES) throw new RangeError("Local draft exceeds the 1 MB storage limit.");
  return serialized;
}

export function readLocalDraft(storage, key) {
  if (!isStorage(storage)) throw new TypeError("A storage adapter and draft key are required.");
  assertDraftKey(key);
  const serialized = storage.getItem(key);
  if (serialized === null) return null;
  if (typeof serialized !== "string" || utf8ByteLength(serialized) > MAX_DRAFT_BYTES) {
    throw new RangeError("Stored draft is invalid or exceeds the 1 MB limit.");
  }
  let envelope;
  try {
    envelope = JSON.parse(serialized);
  } catch {
    throw new SyntaxError("Stored draft is not valid JSON.");
  }
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope) ||
      envelope.schemaVersion !== ENVELOPE_VERSION ||
      typeof envelope.savedAt !== "string" || Number.isNaN(Date.parse(envelope.savedAt)) ||
      !Object.hasOwn(envelope, "document")) {
    throw new TypeError("Stored draft envelope is not supported.");
  }
  return {
    document: normalizeDraftForKey(envelope.document, key),
    savedAt: envelope.savedAt
  };
}

export function writeLocalDraft(storage, key, document, savedAt = new Date().toISOString()) {
  if (!isStorage(storage)) throw new TypeError("A storage adapter and draft key are required.");
  assertDraftKey(key);
  const normalized = normalizeDraftForKey(document, key);
  const serialized = createLocalDraftEnvelope(normalized, savedAt);
  storage.setItem(key, serialized);
  return { savedAt, bytes: utf8ByteLength(serialized) };
}

export const localDraftConstants = Object.freeze({ MAX_DRAFT_BYTES, ENVELOPE_VERSION });
