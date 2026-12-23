import test from "node:test";
import assert from "node:assert/strict";
import { readLocalDraft, writeLocalDraft, createLocalDraftEnvelope } from "../lib/editor/local-draft-store.mjs";

const document = {
  id: "qam-home-page",
  slug: "home",
  status: "draft",
  version: 3,
  nodes: [{
    id: "hero-section",
    type: "section",
    props: { tone: "light", padding: "large" },
    children: [{
      id: "hero-heading",
      type: "heading",
      props: { level: 1, align: "start" },
      content: { ar: "عنوان", en: "A heading", ru: "Заголовок" }
    }]
  }]
};

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, value); },
    values
  };
}

test("local draft round-trips a validated localized page document", () => {
  const storage = memoryStorage();
  const result = writeLocalDraft(storage, "qamariya:home", document, "2026-12-23T12:00:00.000Z");
  const restored = readLocalDraft(storage, "qamariya:home");
  assert.equal(restored.savedAt, "2026-12-23T12:00:00.000Z");
  assert.deepEqual(restored.document, document);
  assert.ok(result.bytes > 0);
});

test("missing local drafts return null without mutating storage", () => {
  const storage = memoryStorage();
  assert.equal(readLocalDraft(storage, "missing"), null);
  assert.equal(storage.values.size, 0);
});

test("unsupported envelope versions and malformed JSON are rejected", () => {
  const storage = memoryStorage({ bad: "{not-json", old: JSON.stringify({ schemaVersion: 99, savedAt: "2026-12-23T12:00:00.000Z", document }) });
  assert.throws(() => readLocalDraft(storage, "bad"), /valid JSON/);
  assert.throws(() => readLocalDraft(storage, "old"), /not supported/);
});

test("tampered page documents are rejected by the editor schema", () => {
  const storage = memoryStorage({ bad: JSON.stringify({ schemaVersion: 1, savedAt: "2026-12-23T12:00:00.000Z", document: { ...document, nodes: [] } }) });
  assert.throws(() => readLocalDraft(storage, "bad"), /failed validation/);
});

test("invalid documents and timestamps cannot be saved", () => {
  const storage = memoryStorage();
  assert.throws(() => createLocalDraftEnvelope({ ...document, nodes: [] }), /invalid page document/);
  assert.throws(() => writeLocalDraft(storage, "draft", document, "not-a-date"), /timestamp/);
  assert.equal(storage.values.size, 0);
});

test("storage quota errors propagate so the UI can report a failed save", () => {
  const storage = { getItem() { return null; }, setItem() { throw new Error("quota exceeded"); } };
  assert.throws(() => writeLocalDraft(storage, "draft", document), /quota exceeded/);
});

test("measures local draft limits in UTF-8 bytes for Arabic and other multibyte text", () => {
  const storage = memoryStorage();
  const oversized = {
    ...document,
    nodes: Array.from({ length: 250 }, (_, index) => ({
      id: "arabic-" + index,
      type: "paragraph",
      props: {},
      content: { ar: "ع".repeat(3000) }
    }))
  };
  assert.throws(() => writeLocalDraft(storage, "arabic-large", oversized), /1 MB/);
  assert.equal(storage.values.has("arabic-large"), false);
});
