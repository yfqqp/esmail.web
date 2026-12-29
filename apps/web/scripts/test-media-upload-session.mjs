import assert from "node:assert/strict";
import test from "node:test";
import { createMediaUploadSession } from "../lib/media/media-library-upload-session.mjs";

test("upload session takes a synchronous lock and prevents duplicate or concurrent uploads", () => {
  const session = createMediaUploadSession();
  assert.equal(session.begin("hero"), true);
  assert.equal(session.isBusy(), true);
  assert.equal(session.isUploading("hero"), true);
  assert.equal(session.begin("hero"), false);
  assert.equal(session.begin("other"), false);
  assert.equal(session.remove("hero"), false);
  assert.equal(session.clear(), false);
});

test("successful uploads are idempotent until the asset is removed", () => {
  const session = createMediaUploadSession();
  assert.equal(session.begin("hero"), true);
  assert.equal(session.complete("hero"), true);
  assert.equal(session.isBusy(), false);
  assert.equal(session.hasUploaded("hero"), true);
  assert.equal(session.begin("hero"), false);
  assert.equal(session.complete("hero"), false);
  assert.equal(session.remove("hero"), true);
  assert.equal(session.hasUploaded("hero"), false);
  assert.equal(session.begin("hero"), true);
});

test("failed uploads release the lock and can be retried without marking success", () => {
  const session = createMediaUploadSession();
  assert.equal(session.begin("hero"), true);
  assert.equal(session.fail("other"), false);
  assert.equal(session.fail("hero"), true);
  assert.equal(session.hasUploaded("hero"), false);
  assert.equal(session.begin("hero"), true);
  assert.equal(session.fail("hero"), true);
});

test("clearing a session is rejected while uploading and resets completed ids otherwise", () => {
  const session = createMediaUploadSession();
  assert.equal(session.begin("hero"), true);
  assert.equal(session.clear(), false);
  assert.equal(session.fail("hero"), true);
  assert.equal(session.begin("hero"), true);
  assert.equal(session.complete("hero"), true);
  assert.equal(session.clear(), true);
  assert.equal(session.hasUploaded("hero"), false);
});
