import test from "node:test";
import assert from "node:assert/strict";
import {
  CMS_LOCAL_WORKSPACE_KEY,
  parseCmsWorkspaceBackup,
  readCmsLocalWorkspace,
  serializeCmsWorkspaceBackup,
  writeCmsLocalWorkspace,
  mergeCmsWorkspaceBackup
} from "../lib/cms/cms-local-workspace.mjs";

const date = "2026-12-23T12:00:00.000Z";
const doc = (id, slug = id) => ({
  id, type: "page", slug, status: "draft", version: 1,
  translations: {
    ar: { title: "عنوان", summary: "ملخص", body: "محتوى" },
    en: { title: "Title", summary: "Summary", body: "Body" }
  },
  tags: ["cms"], updatedAt: date, updatedBy: "editor"
});
const workspace = (overrides = {}) => ({
  documents: [doc("page-one"), doc("page-two")],
  selectedId: "page-one",
  events: ["page-one · saved"],
  versionHistory: { "page-one": [doc("page-one")] },
  ...overrides
});
function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, value); }
  };
}

test("round-trips an offline CMS workspace with selection, activity and history", () => {
  const state = workspace();
  const json = serializeCmsWorkspaceBackup(state, date);
  const restored = parseCmsWorkspaceBackup(json);
  assert.equal(restored.savedAt, date);
  assert.deepEqual(restored.workspace, state);
  assert.notEqual(restored.workspace.documents, state.documents);
});

test("persists and restores through a storage adapter", () => {
  const adapter = storage();
  const result = writeCmsLocalWorkspace(adapter, workspace(), CMS_LOCAL_WORKSPACE_KEY, date);
  const restored = readCmsLocalWorkspace(adapter);
  assert.equal(result.bytes, new TextEncoder().encode(adapter.values.get(CMS_LOCAL_WORKSPACE_KEY)).byteLength);
  assert.deepEqual(restored.workspace, workspace());
});

test("missing workspace is a clean null result", () => {
  assert.equal(readCmsLocalWorkspace(storage()), null);
});

test("rejects malformed, unsupported and oversized backup envelopes", () => {
  assert.throws(() => parseCmsWorkspaceBackup("{"), /valid JSON/);
  assert.throws(() => parseCmsWorkspaceBackup(JSON.stringify({ schemaVersion: 99, savedAt: date, workspace: workspace() })), /unsupported/);
  assert.throws(() => parseCmsWorkspaceBackup("x".repeat(5_000_001)), /exceeds 5 MB/);
  assert.throws(() => serializeCmsWorkspaceBackup(workspace(), "bad-date"), /timestamp/);
});

test("rejects invalid documents, duplicate IDs and duplicate slugs", () => {
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ documents: [{ ...doc("bad"), slug: "../bad" }] })), /failed validation/);
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ documents: [doc("same"), doc("same", "other")] })), /identifiers must be unique/);
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ documents: [doc("one", "same"), doc("two", "same")] })), /slugs must be unique/);
});

test("rejects selection pointers, activity and history outside their bounds", () => {
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ selectedId: "missing" })), /Selected CMS document/);
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ events: Array.from({ length: 51 }, () => "event") })), /activity/);
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ versionHistory: { "page-one": [doc("other")] } })), /mismatched snapshot/);
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ versionHistory: { "page-one": Array.from({ length: 11 }, () => doc("page-one")) } })), /10 local history/);
});

test("published content must satisfy the CMS publication schema", () => {
  const published = { ...doc("live"), status: "published", publishedAt: date, publishedBy: "owner", translations: { ar: doc("a").translations.ar } };
  assert.throws(() => serializeCmsWorkspaceBackup(workspace({ documents: [published], selectedId: "live", versionHistory: {} })), /failed validation/);
});

test("storage failures propagate without returning a false success", () => {
  const adapter = { getItem() { return null; }, setItem() { throw new Error("quota exceeded"); } };
  assert.throws(() => writeCmsLocalWorkspace(adapter, workspace()), /quota exceeded/);
});


test("enforces the 5 MB backup limit using UTF-8 bytes, including Arabic text", () => {
  const longArabicBody = "محتوى".repeat(2_000);
  const documents = Array.from({ length: 250 }, (_, index) => ({
    ...doc("arabic-" + index, "arabic-" + index),
    translations: {
      ar: { title: "عنوان", summary: "ملخص", body: longArabicBody },
      en: { title: "Title", summary: "Summary", body: "Body" }
    }
  }));
  const candidate = {
    documents,
    selectedId: documents[0].id,
    events: [],
    versionHistory: {}
  };
  const serialized = JSON.stringify({
    schemaVersion: 1,
    savedAt: date,
    workspace: candidate
  });
  assert.ok(serialized.length < 5_000_000, "fixture should fit the old character-count limit");
  assert.ok(new TextEncoder().encode(serialized).byteLength > 5_000_000);
  assert.throws(() => serializeCmsWorkspaceBackup(candidate, date), /5 MB/);
  assert.throws(() => parseCmsWorkspaceBackup(serialized), /exceeds 5 MB/);
});


test("merges a validated backup without replacing current records or selection", () => {
  const current = workspace();
  const incoming = { documents: [doc("page-one"), doc("page-three", "page-three")], selectedId: "page-three", events: ["remote event"], versionHistory: { "page-three": [doc("page-three")] } };
  const result = mergeCmsWorkspaceBackup(current, serializeCmsWorkspaceBackup(incoming, date), "2026-12-24T10:00:00.000Z");
  assert.equal(result.importedCount, 1);
  assert.equal(result.skippedDuplicates, 1);
  assert.equal(result.workspace.selectedId, current.selectedId);
  assert.deepEqual(result.workspace.documents.map((item) => item.id), ["page-one", "page-two", "page-three"]);
  assert.equal(result.workspace.documents[2].status, "draft");
  assert.equal(result.workspace.documents[2].version, 1);
  assert.equal(result.workspace.versionHistory["page-three"].length, 1);
  assert.equal(result.workspace.events[0], "Backup merge: 1 imported, 1 duplicates skipped");
  assert.equal(result.workspace.events[1], "remote event");
  assert.deepEqual(current, workspace());
});

test("remaps imported ID and slug collisions without overwriting existing content", () => {
  const current = workspace();
  const incoming = { documents: [doc("page-one", "page-two"), doc("other", "page-one")], selectedId: "page-one", events: [], versionHistory: {} };
  const result = mergeCmsWorkspaceBackup(current, serializeCmsWorkspaceBackup(incoming, date), date);
  assert.equal(result.importedCount, 2);
  assert.notEqual(result.workspace.documents[2].id, "page-one");
  assert.notEqual(result.workspace.documents[2].slug, "page-two");
  assert.notEqual(result.workspace.documents[3].slug, "page-one");
  assert.equal(result.workspace.documents[0].slug, "page-one");
  assert.equal(result.workspace.documents[1].slug, "page-two");
});

test("rejects malformed backup or capacity overflow atomically", () => {
  assert.throws(() => mergeCmsWorkspaceBackup(workspace(), "{"), /valid JSON/);
  const full = workspace({ documents: Array.from({ length: 500 }, (_, index) => doc("page-" + index, "slug-" + index)), selectedId: "page-0", versionHistory: {} });
  const backup = serializeCmsWorkspaceBackup({ documents: [doc("extra-page")], selectedId: "extra-page", events: [], versionHistory: {} }, date);
  assert.throws(() => mergeCmsWorkspaceBackup(full, backup, date), /500 document limit/);
  assert.equal(full.documents.length, 500);
});

test("rejects invalid current workspaces before processing backup data", () => {
  const invalid = workspace({ selectedId: "missing" });
  assert.throws(() => mergeCmsWorkspaceBackup(invalid, serializeCmsWorkspaceBackup(workspace(), date)), /Selected CMS document/);
});

test("does not mistake cross-record ID and slug collisions for an exact duplicate", () => {
  const current = workspace();
  const incoming = {
    documents: [doc("page-one", "page-two")],
    selectedId: "page-one",
    events: [],
    versionHistory: {}
  };
  const result = mergeCmsWorkspaceBackup(current, serializeCmsWorkspaceBackup(incoming, date), date);
  assert.equal(result.importedCount, 1);
  assert.equal(result.skippedDuplicates, 0);
  assert.notEqual(result.workspace.documents[2].id, "page-one");
  assert.notEqual(result.workspace.documents[2].slug, "page-two");
  assert.equal(result.workspace.documents[0].slug, "page-one");
  assert.equal(result.workspace.documents[1].slug, "page-two");
});


test("records a local merge audit event and remaps imported version history", () => {
  const current = workspace();
  const imported = doc("page-one", "new-page-one");
  const incoming = {
    documents: [imported],
    selectedId: imported.id,
    events: ["source backup activity"],
    versionHistory: { "page-one": [doc("page-one")] }
  };
  const result = mergeCmsWorkspaceBackup(current, serializeCmsWorkspaceBackup(incoming, date), date);
  const added = result.workspace.documents[2];
  assert.notEqual(added.id, "page-one");
  assert.equal(result.workspace.versionHistory[added.id].length, 1);
  assert.equal(result.workspace.versionHistory[added.id][0].id, added.id);
  assert.equal(result.workspace.events[0], "Backup merge: 1 imported, 0 duplicates skipped");
  assert.equal(result.workspace.events[1], "source backup activity");
});

test("does not add a merge audit event when a backup contains only exact duplicates", () => {
  const current = workspace();
  const incoming = {
    documents: current.documents,
    selectedId: current.selectedId,
    events: ["backup activity"],
    versionHistory: current.versionHistory
  };
  const result = mergeCmsWorkspaceBackup(current, serializeCmsWorkspaceBackup(incoming, date), date);
  assert.equal(result.importedCount, 0);
  assert.equal(result.skippedDuplicates, 2);
  assert.deepEqual(result.workspace.events.slice(0, 2), ["backup activity", "page-one · saved"]);
});

test("reports UTF-8 byte size when persisting non-ASCII CMS workspaces", () => {
  const adapter = storage();
  const state = workspace({
    documents: [{ ...doc("arabic"), translations: {
      ar: { title: "عنوان", summary: "ملخص", body: "محتوى عربي" },
      en: { title: "Title", summary: "Summary", body: "Body" }
    } }],
    selectedId: "arabic",
    versionHistory: {}
  });
  const result = writeCmsLocalWorkspace(adapter, state, CMS_LOCAL_WORKSPACE_KEY, date);
  const stored = adapter.values.get(CMS_LOCAL_WORKSPACE_KEY);
  assert.equal(result.bytes, new TextEncoder().encode(stored).byteLength);
  assert.ok(result.bytes > stored.length);
});
