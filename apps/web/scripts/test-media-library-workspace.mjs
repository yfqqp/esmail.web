import assert from "node:assert/strict";
import test from "node:test";
import { createMediaDraft, updateMediaDraft } from "../lib/media/media-library-model.mjs";
import { createMediaWorkspaceSnapshot, parseMediaWorkspaceBackup, restoreMediaWorkspaceSnapshot, MEDIA_WORKSPACE_MAX_BYTES } from "../lib/media/media-library-workspace.mjs";

const drafts = [
  updateMediaDraft([createMediaDraft({ name: "hero.webp", type: "image/webp", size: 4096, lastModified: 1700000000000 }, "hero", "blob:temporary")], "hero", { title: "Hero", altText: "A welcoming entrance", folder: "Campaign", tags: ["homepage", "hero"], dimensions: { width: 1200, height: 800 } })[0],
  createMediaDraft({ name: "unsupported.svg", type: "image/svg+xml", size: 90, lastModified: 1700000001000 }, "rejected")
];

test("workspace snapshots preserve editorial metadata but exclude binary and transient browser data", () => {
  const snapshot = createMediaWorkspaceSnapshot(drafts, "2026-12-23T12:00:00.000Z");
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.count, 2);
  assert.equal(snapshot.assets[0].altText, "A welcoming entrance");
  assert.equal(snapshot.assets[0].folder, "Campaign");
  assert.deepEqual(snapshot.assets[0].tags, ["homepage", "hero"]);
  assert.deepEqual(snapshot.assets[0].dimensions, { width: 1200, height: 800 });
  assert.equal("previewUrl" in snapshot.assets[0], false);
  assert.equal("file" in snapshot.assets[0], false);
  assert.equal("valid" in snapshot.assets[0], false);
});

test("restores validated drafts without reviving stale object URLs", () => {
  const restored = restoreMediaWorkspaceSnapshot(createMediaWorkspaceSnapshot(drafts));
  assert.equal(restored.length, 2);
  assert.equal(restored[0].valid, true);
  assert.equal(restored[0].previewUrl, null);
  assert.equal(restored[0].title, "Hero");
  assert.equal(restored[0].altText, "A welcoming entrance");
  assert.equal(restored[0].folder, "Campaign");
  assert.deepEqual(restored[0].tags, ["homepage", "hero"]);
  assert.equal(restored[1].valid, false);
  assert.equal(restored[1].reason, "unsupported_type");
});

test("round-trips JSON backups and rejects corrupt, oversized, duplicate or unsafe records", () => {
  const restored = parseMediaWorkspaceBackup(JSON.stringify(createMediaWorkspaceSnapshot(drafts)));
  assert.equal(restored[0].id, "hero");
  assert.throws(() => parseMediaWorkspaceBackup("{broken"), /valid JSON/);
  assert.throws(() => parseMediaWorkspaceBackup("x".repeat(MEDIA_WORKSPACE_MAX_BYTES + 1)), /too large/);
  const duplicate = createMediaWorkspaceSnapshot(drafts);
  duplicate.assets[1].id = duplicate.assets[0].id;
  assert.throws(() => restoreMediaWorkspaceSnapshot(duplicate), /invalid asset metadata/);
  const invalidTags = createMediaWorkspaceSnapshot(drafts);
  invalidTags.assets[0].tags = ["duplicate", "duplicate"];
  assert.throws(() => restoreMediaWorkspaceSnapshot(invalidTags), /invalid asset metadata/);
  const unsafe = createMediaWorkspaceSnapshot(drafts);
  unsafe.assets[0].altText = "x".repeat(301);
  assert.throws(() => restoreMediaWorkspaceSnapshot(unsafe), /invalid asset metadata/);
  assert.throws(() => restoreMediaWorkspaceSnapshot({ schemaVersion: 2, assets: [], count: 0 }), /format is invalid/);
});


test("merges portable backups without replacing local drafts, remapping ID collisions and skipping identical files", async () => {
  const { mergeMediaWorkspaceBackup } = await import("../lib/media/media-library-workspace.mjs");
  const current = [drafts[0]];
  const incoming = [
    { ...drafts[0], id: "hero-duplicate", title: "Duplicate metadata" },
    createMediaDraft({ name: "new-image.png", type: "image/png", size: 120, lastModified: 1700000002000 }, "hero")
  ];
  const backup = JSON.stringify(createMediaWorkspaceSnapshot(incoming));
  const merged = mergeMediaWorkspaceBackup(current, backup);
  assert.equal(merged.items.length, 2);
  assert.equal(merged.importedCount, 1);
  assert.equal(merged.skippedDuplicates, 1);
  assert.equal(merged.items[0].id, "hero");
  assert.notEqual(merged.items[1].id, "hero");
  assert.equal(merged.items[1].name, "new-image.png");
  assert.equal(merged.items[1].previewUrl, null);
});

test("merge rejects invalid current queues and capacity overflow without mutating existing drafts", async () => {
  const { mergeMediaWorkspaceBackup } = await import("../lib/media/media-library-workspace.mjs");
  const current = Array.from({ length: 24 }, (_, index) => createMediaDraft({ name: `local-${index}.png`, type: "image/png", size: 100, lastModified: index + 1 }, `local-${index}`));
  const incoming = createMediaDraft({ name: "overflow.png", type: "image/png", size: 200, lastModified: 999 }, "overflow");
  const backup = JSON.stringify(createMediaWorkspaceSnapshot([incoming]));
  assert.throws(() => mergeMediaWorkspaceBackup(current, backup), /exceed the 24-item/);
  assert.equal(current.length, 24);
  assert.throws(() => mergeMediaWorkspaceBackup({}, backup), /current media workspace is invalid/);
});
