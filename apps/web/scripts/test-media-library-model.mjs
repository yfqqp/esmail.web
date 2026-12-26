import assert from "node:assert/strict";
import test from "node:test";
import { createMediaDraft, filterMediaDrafts, getMediaLibrarySummary, removeMediaDraft, updateMediaDraft, createMediaMetadataManifest, mergeMediaTags } from "../lib/media/media-library-model.mjs";

const files = [
  createMediaDraft({ name: "zeta.webp", type: "image/webp", size: 4000, lastModified: 300 }, "z"),
  createMediaDraft({ name: "alpha.png", type: "image/png", size: 1200, lastModified: 100 }, "a"),
  createMediaDraft({ name: "notes.svg", type: "image/svg+xml", size: 300, lastModified: 200 }, "s")
];

test("creates local drafts with safe validation and editable metadata defaults", () => {
  assert.equal(files[0].valid, true);
  assert.equal(files[0].previewUrl, null);
  assert.equal(files[0].title, "zeta");
  assert.equal(files[0].altText, "");
  assert.equal(files[2].valid, false);
  assert.equal(files[2].reason, "unsupported_type");
  assert.throws(() => createMediaDraft(null, "x"), TypeError);
  assert.throws(() => createMediaDraft({ name: "x" }, " "), TypeError);
});

test("updates only editable fields and rejects protected metadata mutation", () => {
  const changed = updateMediaDraft(files, "a", { title: "Logo", altText: "Qamariya mark" });
  assert.equal(changed[1].title, "Logo");
  assert.equal(changed[1].altText, "Qamariya mark");
  assert.equal(files[1].title, "alpha");
  assert.throws(() => updateMediaDraft(files, "a", { valid: true }), /protected field/);
  assert.throws(() => updateMediaDraft(files, "a", { title: "x".repeat(121) }), /120 characters/);
  assert.throws(() => updateMediaDraft(files, "a", { altText: "x".repeat(301) }), /300 characters/);
  assert.throws(() => updateMediaDraft(files, "a", { dimensions: { width: 0, height: 20 } }), /positive safe integers/);
  assert.throws(() => updateMediaDraft(files, "a", { folder: "x".repeat(61) }), /folder/);
  assert.throws(() => updateMediaDraft(files, "a", { tags: ["same", "same"] }), /unique/);
  assert.throws(() => updateMediaDraft(files, "a", { tags: ["x".repeat(33)] }), /unique/);
});

test("filters by file name, title, alt text, folder and tags", () => {
  const edited = updateMediaDraft(files, "z", { altText: "Founder portrait", folder: "Brand", tags: ["identity", "hero"] });
  assert.deepEqual(filterMediaDrafts(edited, { query: "founder" }).map((item) => item.id), ["z"]);
  assert.deepEqual(filterMediaDrafts(edited, { query: "brand" }).map((item) => item.id), ["z"]);
  assert.deepEqual(filterMediaDrafts(edited, { query: "identity" }).map((item) => item.id), ["z"]);
  assert.deepEqual(filterMediaDrafts(edited, { query: "alpha", filter: "valid" }).map((item) => item.id), ["a"]);
  assert.deepEqual(filterMediaDrafts(edited, { filter: "invalid" }).map((item) => item.id), ["s"]);
  assert.deepEqual(filterMediaDrafts(edited, { filter: "missing-alt" }).map((item) => item.id), ["a"]);
  assert.deepEqual(filterMediaDrafts(edited, { query: "missing" }), []);
  assert.deepEqual(filterMediaDrafts(edited, { filter: "unknown" }), []);
});

test("sorts by newest, oldest, name and file size without mutating the source array", () => {
  assert.deepEqual(filterMediaDrafts(files).map((item) => item.id), ["z", "s", "a"]);
  assert.deepEqual(filterMediaDrafts(files, { sort: "oldest" }).map((item) => item.id), ["a", "s", "z"]);
  assert.deepEqual(filterMediaDrafts(files, { sort: "name" }).map((item) => item.id), ["a", "s", "z"]);
  assert.deepEqual(filterMediaDrafts(files, { sort: "largest" }).map((item) => item.id), ["z", "a", "s"]);
  assert.deepEqual(files.map((item) => item.id), ["z", "a", "s"]);
});

test("removes one draft and reports queue totals accurately", () => {
  const remaining = removeMediaDraft(files, "s");
  assert.deepEqual(remaining.map((item) => item.id), ["z", "a"]);
  assert.deepEqual(getMediaLibrarySummary(files), { count: 3, validCount: 2, invalidCount: 1, missingAltCount: 2, altTextCoverage: 0, totalBytes: 5500, maxItems: 24, maxBytesPerFile: 10 * 1024 * 1024 });
});


test("exports a portable metadata manifest without transient preview URLs or file bytes", () => {
  const edited = updateMediaDraft(files, "z", { title: "Hero image", altText: "A welcoming entrance", dimensions: { width: 1200, height: 800 } });
  const manifest = createMediaMetadataManifest(edited, "2026-12-23T00:00:00.000Z");
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.count, 3);
  assert.equal(manifest.exportedAt, "2026-12-23T00:00:00.000Z");
  assert.equal(manifest.assets[0].fileName, "zeta.webp");
  assert.equal(manifest.assets[0].title, "Hero image");
  assert.equal(manifest.assets[0].folder, "Unsorted");
  assert.deepEqual(manifest.assets[0].tags, []);
  assert.deepEqual(manifest.assets[0].dimensions, { width: 1200, height: 800 });
  assert.equal(manifest.assets[0].needsAltText, false);
  assert.equal(manifest.assets[1].needsAltText, true);
  assert.deepEqual(getMediaLibrarySummary(edited), { count: 3, validCount: 2, invalidCount: 1, missingAltCount: 1, altTextCoverage: 50, totalBytes: 5500, maxItems: 24, maxBytesPerFile: 10 * 1024 * 1024 });
  assert.equal("previewUrl" in manifest.assets[0], false);
  assert.equal("file" in manifest.assets[0], false);
  assert.throws(() => createMediaMetadataManifest(null), /must be an array/);
  assert.throws(() => createMediaMetadataManifest(files, "not-a-date"), /timestamp/);
});


test("workspace snapshots preserve metadata while excluding previews and file bytes", async () => {
  const { createMediaWorkspaceSnapshot, restoreMediaWorkspaceSnapshot, parseMediaWorkspaceBackup } = await import("../lib/media/media-library-workspace.mjs");
  const source = updateMediaDraft([createMediaDraft({ name: "hero.png", type: "image/png", size: 1200, lastModified: 10 }, "hero", "blob:secret")], "hero", { title: "Hero", altText: "Entrance", dimensions: { width: 800, height: 600 } });
  const snapshot = createMediaWorkspaceSnapshot(source, "2026-12-23T12:00:00.000Z");
  assert.equal(snapshot.assets[0].altText, "Entrance");
  assert.equal("previewUrl" in snapshot.assets[0], false);
  const restored = restoreMediaWorkspaceSnapshot(snapshot);
  assert.equal(restored[0].previewUrl, null);
  assert.equal(restored[0].valid, true);
  assert.deepEqual(parseMediaWorkspaceBackup(JSON.stringify(snapshot)).map((item) => item.id), ["hero"]);
  assert.throws(() => restoreMediaWorkspaceSnapshot({ schemaVersion: 2 }), /format is invalid/);
});


test("normalizes folder and tag metadata and merges tags case-insensitively", () => {
  const changed = updateMediaDraft(files, "a", {
    folder: "  Cafe\u0301  ",
    tags: [" Hero ", "Launch"]
  });
  assert.equal(changed[1].folder, "Café");
  assert.deepEqual(changed[1].tags, ["Hero", "Launch"]);
  assert.deepEqual(mergeMediaTags(["Hero", "Shared"], ["hero", "Launch", "SHARED", "new", "NEW"]), ["Hero", "Shared", "Launch", "new"]);
  assert.deepEqual(mergeMediaTags(["a", "b", "c"], ["A", "d"]), ["a", "b", "c", "d"]);
  assert.throws(() => mergeMediaTags("hero", ["new"]), /must be arrays/);
  assert.throws(() => mergeMediaTags([], ["x".repeat(33)]), /32 characters/);
  assert.throws(() => updateMediaDraft(files, "a", { tags: [" Hero ", "hero"] }), /unique/);
});


test("normalizes compatibility Unicode and whitespace consistently for tags and search", () => {
  const merged = mergeMediaTags(["Hero", "Ｃａｍｐａｉｇｎ"], ["hero", "Campaign", "  Ｌａｕｎｃｈ  "]);
  assert.deepEqual(merged, ["Hero", "Campaign", "Launch"]);
  const edited = updateMediaDraft(files, "a", { tags: ["Ｃａｍｐａｉｇｎ"], folder: "  Ｂｒａｎｄ  " });
  assert.equal(edited[1].folder, "Brand");
  assert.deepEqual(filterMediaDrafts(edited, { query: "brand" }).map((item) => item.id), ["a"]);
  assert.deepEqual(filterMediaDrafts(edited, { query: "CAMPAIGN" }).map((item) => item.id), ["a"]);
  assert.throws(() => updateMediaDraft(files, "a", { tags: ["Hero", "Ｈｅｒｏ"] }), /unique/);
  assert.throws(() => updateMediaDraft(files, "a", { folder: "ﬃ".repeat(21) }), /folder/);
  assert.throws(() => updateMediaDraft(files, "a", { tags: ["ﬃ".repeat(11)] }), /unique/);
  assert.throws(() => mergeMediaTags([], ["ﬃ".repeat(11)]), /32 characters/);
});
