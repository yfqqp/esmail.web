import assert from "node:assert/strict";
import test from "node:test";
import { MEDIA_UPLOAD_MAX_BYTES, MEDIA_UPLOAD_MIME_TYPES, validateMediaUploadMetadata } from "../lib/media/media-upload-policy.mjs";

test("accepts supported raster image formats within the size limit", () => {
  for (const mimeType of MEDIA_UPLOAD_MIME_TYPES) {
    assert.equal(validateMediaUploadMetadata({ mimeType, sizeBytes: 1200 }).valid, true);
  }
  assert.equal(validateMediaUploadMetadata({ mimeType: "image/png", sizeBytes: MEDIA_UPLOAD_MAX_BYTES }).valid, true);
});

test("rejects SVG, documents, unknown MIME types and oversized files", () => {
  assert.deepEqual(validateMediaUploadMetadata({ mimeType: "image/svg+xml", sizeBytes: 100 }), { valid: false, reason: "unsupported_type" });
  assert.deepEqual(validateMediaUploadMetadata({ mimeType: "application/pdf", sizeBytes: 100 }), { valid: false, reason: "unsupported_type" });
  assert.deepEqual(validateMediaUploadMetadata({ mimeType: "image/png", sizeBytes: MEDIA_UPLOAD_MAX_BYTES + 1 }), { valid: false, reason: "invalid_size" });
});

test("rejects malformed or caller-extended metadata", () => {
  assert.deepEqual(validateMediaUploadMetadata({ mimeType: "image/png", sizeBytes: 1, publicId: "forged" }), { valid: false, reason: "invalid_request" });
  assert.deepEqual(validateMediaUploadMetadata(null), { valid: false, reason: "invalid_request" });
  assert.deepEqual(validateMediaUploadMetadata({ mimeType: "image/jpeg", sizeBytes: 0 }), { valid: false, reason: "invalid_size" });
});
