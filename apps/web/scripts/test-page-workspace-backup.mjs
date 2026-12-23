import test from "node:test";
import assert from "node:assert/strict";
import { addPageToWorkspace, pageDraftStorageKey, pageWorkspaceConstants, readPageWorkspace, writePageWorkspace } from "../lib/editor/page-workspace.mjs";
import { createPageWorkspaceBackup, parsePageWorkspaceBackup, restorePageWorkspaceBackup, pageWorkspaceBackupConstants } from "../lib/editor/page-workspace-backup.mjs";
import { createEditorHistory } from "../lib/editor/page-document.mjs";
import { writeLocalDraft, readLocalDraft } from "../lib/editor/local-draft-store.mjs";

function storage(seed = {}, failOnWrite = null) {
  const values = new Map(Object.entries(seed));
  let writes = 0;
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => {
      writes += 1;
      if (failOnWrite !== null && writes === failOnWrite) throw new Error("Quota exceeded");
      values.set(key, String(value));
    },
    removeItem: (key) => values.delete(key),
    values
  };
}
const page = (slug, text) => ({
  id: "page-" + slug, slug, status: "draft", version: 1,
  nodes: [{ id: "heading-" + slug, type: "heading", props: { level: 1 }, content: { ar: text, en: text, ru: text } }]
});

test("workspace backup contains the current active document and every other saved page", () => {
  const store = storage();
  const workspace = { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "about" };
  writePageWorkspace(store, workspace);
  writeLocalDraft(store, pageDraftStorageKey("home"), page("home", "Home snapshot"));
  const serialized = createPageWorkspaceBackup(store, workspace, page("about", "About current edits"), "2026-12-24T10:00:00.000Z");
  const backup = parsePageWorkspaceBackup(serialized);
  assert.deepEqual(backup.workspace, workspace);
  assert.equal(backup.pages.length, 2);
  assert.equal(backup.pages.find((item) => item.slug === "home").document.nodes[0].content.ar, "Home snapshot");
  assert.equal(backup.pages.find((item) => item.slug === "about").document.nodes[0].content.ar, "About current edits");
  assert.ok(utf8(serialized) <= pageWorkspaceBackupConstants.MAX_BACKUP_BYTES);
});

function utf8(value) { return new TextEncoder().encode(value).byteLength; }

test("workspace backup refuses to export if a non-active page draft is missing", () => {
  const store = storage();
  const workspace = { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "home" };
  assert.throws(() => createPageWorkspaceBackup(store, workspace, page("home", "Home")), /draft for page \/about is missing/);
});

test("workspace restore replaces all pages and restores the active page index", () => {
  const store = storage();
  writePageWorkspace(store, { schemaVersion: 1, slugs: ["home", "old-page"], activeSlug: "old-page" });
  writeLocalDraft(store, pageDraftStorageKey("home"), page("home", "Old home"));
  writeLocalDraft(store, pageDraftStorageKey("old-page"), page("old-page", "Remove me"));
  const backup = {
    kind: "qamariya-editor-workspace", schemaVersion: 1, savedAt: "2026-12-24T10:00:00.000Z",
    workspace: { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "about" },
    pages: [
      { slug: "home", savedAt: "2026-12-24T10:00:00.000Z", document: page("home", "Restored home") },
      { slug: "about", savedAt: "2026-12-24T10:00:00.000Z", document: page("about", "Restored about") }
    ]
  };
  const result = restorePageWorkspaceBackup(store, backup);
  assert.equal(result.restoredPages, 2);
  assert.deepEqual(readPageWorkspace(store), backup.workspace);
  assert.equal(readLocalDraft(store, pageDraftStorageKey("home")).document.nodes[0].content.ar, "Restored home");
  assert.equal(readLocalDraft(store, pageDraftStorageKey("about")).document.nodes[0].content.ar, "Restored about");
  assert.equal(store.getItem(pageDraftStorageKey("old-page")), null);
});

test("invalid or incomplete backups are rejected before storage changes", () => {
  const store = storage();
  writePageWorkspace(store, { schemaVersion: 1, slugs: ["home"], activeSlug: "home" });
  writeLocalDraft(store, pageDraftStorageKey("home"), page("home", "Keep me"));
  const before = new Map(store.values);
  const valid = {
    kind: "qamariya-editor-workspace", schemaVersion: 1, savedAt: "2026-12-24T10:00:00.000Z",
    workspace: { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "home" },
    pages: [{ slug: "home", savedAt: "2026-12-24T10:00:00.000Z", document: page("home", "Bad partial") }]
  };
  assert.throws(() => parsePageWorkspaceBackup(JSON.stringify(valid)), /exactly one draft/);
  assert.throws(() => parsePageWorkspaceBackup("{broken"), /not valid JSON/);
  assert.throws(() => parsePageWorkspaceBackup("x".repeat(pageWorkspaceBackupConstants.MAX_BACKUP_BYTES + 1)), /5 MB/);
  assert.deepEqual(new Map(store.values), before);
});

test("storage failure rolls the entire workspace back to its previous index and drafts", () => {
  const store = storage();
  writePageWorkspace(store, { schemaVersion: 1, slugs: ["home"], activeSlug: "home" });
  writeLocalDraft(store, pageDraftStorageKey("home"), page("home", "Original"));
  const before = new Map(store.values);
  const backup = {
    kind: "qamariya-editor-workspace", schemaVersion: 1, savedAt: "2026-12-24T10:00:00.000Z",
    workspace: { schemaVersion: 1, slugs: ["home", "about"], activeSlug: "about" },
    pages: [
      { slug: "home", savedAt: "2026-12-24T10:00:00.000Z", document: page("home", "Replacement") },
      { slug: "about", savedAt: "2026-12-24T10:00:00.000Z", document: page("about", "New page") }
    ]
  };
  let writes = 0;
  const failing = {
    getItem: (key) => store.getItem(key),
    setItem: (key, value) => { writes += 1; if (writes === 2) throw new Error("Quota exceeded"); store.setItem(key, value); },
    removeItem: (key) => store.removeItem(key)
  };
  assert.throws(() => restorePageWorkspaceBackup(failing, backup), /Quota exceeded/);
  assert.deepEqual(new Map(store.values), before);
  assert.equal(readLocalDraft(store, pageDraftStorageKey("home")).document.nodes[0].content.ar, "Original");
});

test("workspace backup rejects mismatched slugs and duplicate page entries", () => {
  const backup = {
    kind: "qamariya-editor-workspace", schemaVersion: 1, savedAt: "2026-12-24T10:00:00.000Z",
    workspace: { schemaVersion: 1, slugs: ["home"], activeSlug: "home" },
    pages: [{ slug: "home", savedAt: "2026-12-24T10:00:00.000Z", document: page("not-home", "Mismatch") }]
  };
  assert.throws(() => parsePageWorkspaceBackup(JSON.stringify(backup)), /does not match/);
});
