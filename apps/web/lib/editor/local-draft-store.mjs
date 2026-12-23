import { parsePageDocument, serializePageDocument } from "./page-document.mjs";

const MAX_DRAFT_BYTES = 1_000_000;
const ENVELOPE_VERSION = 1;
const utf8ByteLength = (value) => new TextEncoder().encode(value).byteLength;

function isStorage(storage) {
  return storage && typeof storage.getItem === "function" && typeof storage.setItem === "function";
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
  if (!isStorage(storage) || typeof key !== "string" || !key.trim()) {
    throw new TypeError("A storage adapter and draft key are required.");
  }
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
    document: parsePageDocument(JSON.stringify(envelope.document)),
    savedAt: envelope.savedAt
  };
}

export function writeLocalDraft(storage, key, document, savedAt = new Date().toISOString()) {
  if (!isStorage(storage) || typeof key !== "string" || !key.trim()) {
    throw new TypeError("A storage adapter and draft key are required.");
  }
  const serialized = createLocalDraftEnvelope(document, savedAt);
  storage.setItem(key, serialized);
  return { savedAt, bytes: utf8ByteLength(serialized) };
}

export const localDraftConstants = Object.freeze({ MAX_DRAFT_BYTES, ENVELOPE_VERSION });
