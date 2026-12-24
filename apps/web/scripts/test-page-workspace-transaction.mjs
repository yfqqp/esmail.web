import test from "node:test";
import assert from "node:assert/strict";
import { createPageWorkspaceTransaction } from "../lib/editor/page-workspace-transaction.mjs";
import { pageDraftStorageKey, pageWorkspaceConstants, writePageWorkspace } from "../lib/editor/page-workspace.mjs";
import { pageRevisionHistoryConstants } from "../lib/editor/page-revision-history.mjs";

function storage(seed = {}, failAt = 0) {
  const values = new Map(Object.entries(seed));
  let writes = 0;
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => { writes++; if (failAt && writes === failAt) throw new Error("quota exceeded"); values.set(key, String(value)); },
    removeItem: (key) => { writes++; if (failAt && writes === failAt) throw new Error("quota exceeded"); values.delete(key); },
    values
  };
}

test("commits all workspace writes and returns the operation result", () => {
  const s = storage();
  const result = createPageWorkspaceTransaction(s, ["home", "about"], () => {
    s.setItem(pageDraftStorageKey("home"), "home draft");
    s.setItem(pageDraftStorageKey("about"), "about draft");
    writePageWorkspace(s, { slugs: ["home", "about"], activeSlug: "about" });
    return "committed";
  });
  assert.equal(result, "committed");
  assert.equal(s.getItem(pageDraftStorageKey("about")), "about draft");
  assert.equal(JSON.parse(s.getItem(pageWorkspaceConstants.STORAGE_KEY)).activeSlug, "about");
});

test("rolls back draft, revision and workspace mutations after quota failure", () => {
  const seed = {
    [pageWorkspaceConstants.STORAGE_KEY]: JSON.stringify({ schemaVersion: 1, slugs: ["home"], activeSlug: "home" }),
    [pageDraftStorageKey("home")]: "old draft",
    [pageRevisionHistoryConstants.KEY_PREFIX + "home"]: "old revisions"
  };
  const s = storage(seed, 3);
  assert.throws(() => createPageWorkspaceTransaction(s, ["home", "about"], () => {
    s.setItem(pageDraftStorageKey("home"), "new draft");
    s.setItem(pageRevisionHistoryConstants.KEY_PREFIX + "home", "new revisions");
    s.setItem(pageDraftStorageKey("about"), "new page");
    writePageWorkspace(s, { slugs: ["home", "about"], activeSlug: "about" });
  }), /quota exceeded/);
  for (const [key, value] of Object.entries(seed)) assert.equal(s.getItem(key), value);
  assert.equal(s.getItem(pageDraftStorageKey("about")), null);
});

test("rejects unsafe transaction inputs and asynchronous operations", () => {
  const s = storage();
  assert.throws(() => createPageWorkspaceTransaction(s, [], () => {}));
  assert.throws(() => createPageWorkspaceTransaction(s, ["../admin"], () => {}));
  assert.throws(() => createPageWorkspaceTransaction(s, ["home", "home"], () => {}));
  assert.throws(() => createPageWorkspaceTransaction(s, ["home"], async () => {}), /synchronous/);
});
