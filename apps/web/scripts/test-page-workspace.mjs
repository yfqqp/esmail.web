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
