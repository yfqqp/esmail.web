import test from "node:test";
import assert from "node:assert/strict";
import { addPageToWorkspace, pageDraftStorageKey, readPageWorkspace, removePageFromWorkspace, writePageWorkspace, pageWorkspaceConstants } from "../lib/editor/page-workspace.mjs";
function storage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return { getItem: (key) => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key), values };
}
test("workspace index round-trips active page and page slugs", () => {
  const store = storage(), saved = writePageWorkspace(store, { slugs: ["home", "about"], activeSlug: "about" });
  assert.deepEqual(readPageWorkspace(store), saved); assert.equal(pageDraftStorageKey("about"), "qamariya:visual-editor:about:v1");
});
test("workspace add and remove preserve a valid active page", () => {
  const first = { schemaVersion: 1, slugs: ["home"], activeSlug: "home" }, added = addPageToWorkspace(first, "about");
  assert.deepEqual(added, { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "about" });
  assert.deepEqual(removePageFromWorkspace(added, "about"), first);
  assert.deepEqual(removePageFromWorkspace(added, "home"), { schemaVersion: 1, slugs: ["about"], activeSlug: "about" });
});
test("workspace rejects malformed, duplicate, unsafe and oversized page indexes", () => {
  const store = storage();
  assert.throws(() => writePageWorkspace(store, { slugs: ["home", "../admin"], activeSlug: "home" }));
  assert.throws(() => writePageWorkspace(store, { slugs: ["home", "home"], activeSlug: "home" }));
  assert.throws(() => addPageToWorkspace({ schemaVersion: 1, slugs: ["home"], activeSlug: "home" }, "home"));
  assert.throws(() => pageDraftStorageKey("a/b"));
  assert.throws(() => removePageFromWorkspace({ schemaVersion: 1, slugs: ["home"], activeSlug: "home" }, "home"));
  assert.throws(() => writePageWorkspace(store, { slugs: Array.from({ length: pageWorkspaceConstants.MAX_PAGES + 1 }, (_, i) => `page-${i}`), activeSlug: "page-0" }));
});
test("corrupted local workspace is surfaced rather than silently overwritten", () => {
  assert.throws(() => readPageWorkspace(storage({ [pageWorkspaceConstants.STORAGE_KEY]: "{broken" })), /not valid JSON/);
});
test("workspace helpers reject a stale active slug instead of propagating an invalid index", () => {
  const malformed = { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "missing" };
  assert.throws(() => addPageToWorkspace(malformed, "contact"), /active page/);
  assert.throws(() => removePageFromWorkspace(malformed, "about"), /active page/);
  assert.throws(() => addPageToWorkspace({ schemaVersion: 1, slugs: [], activeSlug: "home" }, "about"));
});

test("renames a page without losing its active draft, revision snapshots or workspace order", async () => {
  const { renamePageInWorkspace, pageDraftStorageKey, writePageWorkspace, readPageWorkspace } = await import("../lib/editor/page-workspace.mjs");
  const { writeLocalDraft, readLocalDraft } = await import("../lib/editor/local-draft-store.mjs");
  const { appendPageRevision, readPageRevisions, writePageRevisions, clearPageRevisions, pageRevisionHistoryConstants } = await import("../lib/editor/page-revision-history.mjs");
  const values = new Map();
  const storage = { getItem: key => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
  const make = (slug, text, version=1) => ({ id: "page-" + slug, slug, status: "draft", version, nodes: [{ id: "heading", type: "heading", props: { level: 1 }, content: { ar: text, en: text, ru: text } }] });
  const workspace = { schemaVersion: 1, slugs: ["home", "about", "contact"], activeSlug: "about" };
  writePageWorkspace(storage, workspace);
  writeLocalDraft(storage, pageDraftStorageKey("about"), make("about", "Current edits", 4));
  appendPageRevision(storage, "about", make("about", "Older snapshot", 2), "2026-12-24T08:00:00Z");
  appendPageRevision(storage, "about", make("about", "Newer snapshot", 3), "2026-12-24T09:00:00Z");
  const nextWorkspace = renamePageInWorkspace(workspace, "about", "profile");
  const renamedDraft = { ...readLocalDraft(storage, pageDraftStorageKey("about")).document, slug: "profile" };
  const renamedHistory = readPageRevisions(storage, "about").map(revision => ({ ...revision, document: { ...revision.document, slug: "profile" } }));
  writeLocalDraft(storage, pageDraftStorageKey("profile"), renamedDraft);
  writePageRevisions(storage, "profile", renamedHistory);
  storage.removeItem(pageDraftStorageKey("about"));
  clearPageRevisions(storage, "about");
  writePageWorkspace(storage, nextWorkspace);
  assert.deepEqual(readPageWorkspace(storage), { schemaVersion: 1, slugs: ["home", "profile", "contact"], activeSlug: "profile" });
  assert.equal(readLocalDraft(storage, pageDraftStorageKey("profile")).document.nodes[0].content.ar, "Current edits");
  assert.deepEqual(readPageRevisions(storage, "profile").map(item => item.document.nodes[0].content.ar), ["Newer snapshot", "Older snapshot"]);
  assert.equal(storage.getItem(pageDraftStorageKey("about")), null);
  assert.equal(storage.getItem(pageRevisionHistoryConstants.KEY_PREFIX + "about"), null);
});
test("rejects renaming to an existing or unsafe slug without changing the workspace", async () => {
  const { renamePageInWorkspace } = await import("../lib/editor/page-workspace.mjs");
  const workspace = { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "about" };
  assert.throws(() => renamePageInWorkspace(workspace, "about", "home"), /already exists/);
  assert.throws(() => renamePageInWorkspace(workspace, "about", "../private"), /URL-safe/);
  assert.throws(() => renamePageInWorkspace(workspace, "missing", "profile"), /does not exist/);
  assert.deepEqual(workspace, { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "about" });
});
