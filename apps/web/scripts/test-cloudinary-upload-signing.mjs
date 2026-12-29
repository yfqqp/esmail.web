import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createCloudinaryUploadAuthorization } from "../lib/media/cloudinary-upload-signing.mjs";

const credentials = {
  cloudName: "qamariya",
  apiKey: "1234567890",
  apiSecret: "secret-" + "x".repeat(40),
  uploadPreset: "qamariya_images",
  nowSeconds: 1797960000
};

function expectedSignature(payload, algorithm = "sha1") {
  const parameters = {
    folder: payload.folder,
    overwrite: "false",
    public_id: payload.publicId,
    upload_preset: payload.uploadPreset,
    allowed_formats: "jpg,jpeg,png,webp,avif",
    timestamp: String(payload.timestamp)
  };
  const canonical = Object.keys(parameters).sort().map((key) => key + "=" + parameters[key]).join("&");
  return createHash(algorithm).update(canonical + credentials.apiSecret).digest("hex");
}

test("creates a signed image-upload authorization without returning the API secret", () => {
  const authorization = createCloudinaryUploadAuthorization(credentials);
  assert.equal(authorization.cloudName, "qamariya");
  assert.equal(authorization.apiKey, credentials.apiKey);
  assert.equal(authorization.timestamp, credentials.nowSeconds);
  assert.equal(authorization.folder, "qamariya/media");
  assert.match(authorization.publicId, /^asset-[0-9a-f-]{36}$/);
  assert.equal(authorization.overwrite, false);
  assert.equal(authorization.allowedFormats, "jpg,jpeg,png,webp,avif");
  assert.equal(authorization.uploadPreset, credentials.uploadPreset);
  assert.equal(authorization.signature, expectedSignature(authorization));
  assert.equal(authorization.signatureAlgorithm, "sha1");
  assert.equal(authorization.uploadUrl, "https://api.cloudinary.com/v1_1/qamariya/image/upload");
  assert.equal(JSON.stringify(authorization).includes(credentials.apiSecret), false);
});

test("uses a unique public ID for every authorization", () => {
  const first = createCloudinaryUploadAuthorization(credentials);
  const second = createCloudinaryUploadAuthorization(credentials);
  assert.notEqual(first.publicId, second.publicId);
});

test("rejects malformed credentials, timestamps and unsafe folders", () => {
  assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, apiSecret: "short" }));
  assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, cloudName: "evil.example" }));
  assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, apiKey: "" }));
  assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, uploadPreset: "bad/preset" }));
  assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, nowSeconds: 1.5 }));
  assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, signatureAlgorithm: "md5" }));
  for (const folder of ["../private", "qamariya//media", "qamariya/../private", "folder?x=1", "/absolute"]) {
    assert.throws(() => createCloudinaryUploadAuthorization({ ...credentials, folder }));
  }
});

test("supports SHA-256 signatures when the account requires that algorithm", () => {
  const authorization = createCloudinaryUploadAuthorization({ ...credentials, signatureAlgorithm: "sha256" });
  assert.equal(authorization.signatureAlgorithm, "sha256");
  assert.equal(authorization.signature, expectedSignature(authorization, "sha256"));
  assert.equal(authorization.signature.length, 64);
});

test("keeps the upload scope fixed to image upload and disables overwrite", () => {
  const authorization = createCloudinaryUploadAuthorization(credentials);
  assert.match(authorization.uploadUrl, /\/image\/upload$/);
  assert.equal(authorization.overwrite, false);
});
