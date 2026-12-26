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
  for (const mimeType of ["image/svg+xml", "application/pdf", "image/gif", "", "text/plain"]) {
    assert.deepEqual(validateMediaUploadMetadata({ mimeType, sizeBytes: 100 }), { valid: false, reason: "unsupported_type" });
  }
  assert.deepEqual(validateMediaUploadMetadata({ mimeType: "image/png", sizeBytes: MEDIA_UPLOAD_MAX_BYTES + 1 }), { valid: false, reason: "invalid_size" });
});

test("rejects malformed or caller-extended metadata", () => {
  for (const value of [null, [], "image/png", { mimeType: "image/jpeg", sizeBytes: 0 }, { mimeType: "image/jpeg", sizeBytes: -1 }, { mimeType: "image/jpeg", sizeBytes: 1.5 }, { mimeType: "image/jpeg", sizeBytes: Number.MAX_SAFE_INTEGER + 1 }, { mimeType: "image/jpeg", sizeBytes: 1, publicId: "forged" }]) {
    assert.deepEqual(validateMediaUploadMetadata(value), { valid: false, reason: value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).some((key) => !["mimeType", "sizeBytes"].includes(key)) ? "invalid_request" : value?.mimeType === "image/jpeg" ? "invalid_size" : "invalid_request" });
  }
});
