import assert from "node:assert/strict";
import test from "node:test";
import { createEditorNodeId } from "../lib/editor/editor-node-id.mjs";

test("creates node IDs using cryptographic UUID entropy", () => {
  const id = createEditorNodeId(7, { randomUUID: () => "123e4567-e89b-12d3-a456-426614174000" });
  assert.equal(id, "node-7-123e4567e89b12d3");
  assert.match(id, /^node-7-[a-f0-9]{16}$/);
});

test("uses cryptographic random bytes when randomUUID is unavailable", () => {
  const id = createEditorNodeId(3, { getRandomValues: bytes => { bytes.set([0,1,2,3,250,251,252,253]); return bytes; } });
  assert.equal(id, "node-3-00010203fafbfcfd");
});

test("fails closed when secure random generation is unavailable or malformed", () => {
  assert.throws(() => createEditorNodeId(1, {}), /Secure random generation is unavailable/);
  assert.throws(() => createEditorNodeId(1, null), /Secure random generation is unavailable/);
  assert.throws(() => createEditorNodeId(1, { randomUUID: () => "not-a-uuid" }), /invalid identifier/);
  assert.throws(() => createEditorNodeId(1, { getRandomValues: () => new Uint8Array(2) }), /invalid bytes/);
});

test("requires a positive safe document version", () => {
  for (const version of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,NaN]) assert.throws(() => createEditorNodeId(version, { randomUUID: () => "123e4567-e89b-12d3-a456-426614174000" }), /document version/);
});
