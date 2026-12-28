import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { CloudinaryMediaVerificationService, MediaUploadVerificationError, verifyCloudinaryUploadResponseSignature } from "../lib/media/media-upload-verification.mjs";

const publicId = "asset-123e4567-e89b-12d3-a456-426614174000";
const env = { CLOUDINARY_CLOUD_NAME: "qamariya", CLOUDINARY_API_SECRET: "secret-" + "x".repeat(40) };
const response = {
  public_id: publicId, resource_type: "image", format: "webp", bytes: 1200, width: 800, height: 600,
  version: 1797960000,
  secure_url: "https://res.cloudinary.com/qamariya/image/upload/v1797960000/qamariya/media/" + publicId + ".webp"
};
response.signature = createHash("sha1")
  .update("public_id=" + publicId + "&version=" + response.version + env.CLOUDINARY_API_SECRET)
  .digest("hex");

function harness({ intent = {}, auditFails = false, commitFails = false } = {}) {
  const calls = [];
  const savedIntent = { id: "intent-1", actorId: "editor-1", publicId, status: "authorized",
    mimeType: "image/webp", sizeBytes: 1200, folder: "qamariya/media", expiresAt: Math.floor(Date.now() / 1000) + 3600, ...intent };
  const service = new CloudinaryMediaVerificationService({
    env,
    uploadIntents: { async findByPublicId(id) { calls.push(["intent", id]); return id === publicId ? savedIntent : null; } },
    assetRepository: { async completeVerifiedUpload(input) { calls.push(["commit", input]); if (commitFails || auditFails) throw new Error(auditFails ? "audit unavailable" : "database unavailable"); return input.asset; } }
  });
  return { service, calls };
}

test("verifies Cloudinary signature and exact authorized metadata before committing an asset", async () => {
  const h = harness();
  const asset = await h.service.verifyUploadedAsset({ publicId, response, actorId: "editor-1" });
  assert.equal(asset.publicId, publicId);
  assert.equal(asset.mimeType, "image/webp");
  assert.equal(asset.sizeBytes, 1200);
  assert.equal(asset.width, 800);
  assert.equal(asset.uploadedBy, "editor-1");
  assert.deepEqual(h.calls.map((call) => call[0]), ["intent", "commit"]);
  assert.equal(h.calls[1][1].idempotencyKey, "cloudinary:" + publicId);
  assert.equal(h.calls[1][1].auditEvent.action, "media.upload.verification_passed");
  assert.equal(JSON.stringify(asset).includes(env.CLOUDINARY_API_SECRET), false);
});

test("rejects unknown, mismatched and revoked upload intents", async () => {
  for (const intent of [{ status: "revoked" }, { publicId: "asset-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" }, { actorId: "" }]) {
    const h = harness({ intent });
    await assert.rejects(() => h.service.verifyUploadedAsset({ publicId, response, actorId: "editor-1" }), MediaUploadVerificationError);
  }
  const h = harness();
  await assert.rejects(() => h.service.verifyUploadedAsset({ publicId: "asset-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", response, actorId: "editor-1" }), MediaUploadVerificationError);
});

test("rejects invalid provider signatures without audit or attachment", async () => {
  const h = harness();
  const tampered = { ...response, signature: "0".repeat(40) };
  await assert.rejects(() => h.service.verifyUploadedAsset({ publicId, response: tampered, actorId: "editor-1" }), /signature is invalid/);
  assert.deepEqual(h.calls.map((call) => call[0]), ["intent"]);
});

test("accepts Cloudinary legacy-folder public IDs only when the exact expected folder path is present", async () => {
  const h = harness();
  const legacyPublicId = "qamariya/media/" + publicId;
  const legacyResponse = {
    ...response,
    public_id: legacyPublicId,
    secure_url: "https://res.cloudinary.com/qamariya/image/upload/v" + response.version + "/" + legacyPublicId + ".webp"
  };
  legacyResponse.signature = createHash("sha1")
    .update("public_id=" + legacyPublicId + "&version=" + legacyResponse.version + env.CLOUDINARY_API_SECRET)
    .digest("hex");
  const asset = await h.service.verifyUploadedAsset({ publicId, response: legacyResponse, actorId: "editor-1" });
  assert.equal(asset.publicId, publicId);
  assert.equal(asset.providerPublicId, legacyPublicId);
});

test("rejects non-canonical provider versions and URLs with explicit ports", async () => {
  for (const bad of [{ ...response, version: "1e3" }, { ...response, secure_url: "https://res.cloudinary.com:443/qamariya/image/upload/v1797960000/qamariya/media/" + publicId + ".webp" }]) {
    const h = harness(); await assert.rejects(() => h.service.verifyUploadedAsset({ publicId, response: bad, actorId: "editor-1" }), MediaUploadVerificationError);
  }
});
test("rejects tampered URLs, formats, oversized files and unsafe dimensions", async () => {
  const badResponses = [
    { ...response, secure_url: "http://res.cloudinary.com/qamariya/image/upload/asset.webp" },
    { ...response, secure_url: "https://evil.example/qamariya/image/upload/asset.webp" },
    { ...response, secure_url: "https://res.cloudinary.com/other/image/upload/asset.webp" },
    { ...response, secure_url: "https://res.cloudinary.com/qamariya/image/upload/v1797960000/qamariya/media/forged.webp" },
    { ...response, format: "svg" }, { ...response, bytes: 12 * 1024 * 1024 + 1 },
    { ...response, width: 12001 }, { ...response, width: 12000, height: 12000 },
    { ...response, resource_type: "raw" }, { ...response, public_id: "another-id" }
  ];
  for (const bad of badResponses) {
    const h = harness();
    await assert.rejects(() => h.service.verifyUploadedAsset({ publicId, response: bad, actorId: "editor-1" }), MediaUploadVerificationError);
    assert.equal(h.calls.some((call) => call[0] === "commit"), false);
  }
});

test("fails closed when audit or the atomic repository commit is unavailable", async () => {
  const audit = harness({ auditFails: true });
  await assert.rejects(() => audit.service.verifyUploadedAsset({ publicId, response, actorId: "editor-1" }), /committed atomically/);
  assert.equal(audit.calls.some((call) => call[0] === "commit"), true);
  const commit = harness({ commitFails: true });
  await assert.rejects(() => commit.service.verifyUploadedAsset({ publicId, response, actorId: "editor-1" }), /committed atomically/);
});

test("rejects expired or cross-user upload intents", async () => {
  const expired = harness({ intent: { expiresAt: 1 } });
  await assert.rejects(() => expired.service.verifyUploadedAsset({ publicId, response, actorId: "editor-1" }), /expired/);
  const wrongActor = harness();
  await assert.rejects(() => wrongActor.service.verifyUploadedAsset({ publicId, response, actorId: "another-editor" }), /No matching authorized upload intent/);
});

test("returns a previously verified asset idempotently without repeating side effects", async () => {
  const existingAsset = { publicId, secureUrl: response.secure_url };
  const h = harness({ intent: { status: "verified", asset: existingAsset } });
  assert.equal(await h.service.verifyUploadedAsset({ publicId, response, actorId: "editor-1" }), existingAsset);
  assert.deepEqual(h.calls.map((call) => call[0]), ["intent"]);
});

test("matches the Cloudinary documented SHA-1 response signature example", () => {
  const documented = { public_id: "sample", version: "1315060510", signature: "912d90b6fe28aa6820cf928bc440a65a0f36e002" };
  assert.equal(verifyCloudinaryUploadResponseSignature(documented, "abcd"), true);
  assert.equal(verifyCloudinaryUploadResponseSignature({ ...documented, version: "1315060511" }, "abcd"), false);
  assert.equal(verifyCloudinaryUploadResponseSignature(documented, "abcd", "sha256"), false);
  const sha256 = { ...documented, signature: createHash("sha256").update("public_id=sample&version=1315060510abcd").digest("hex") };
  assert.equal(verifyCloudinaryUploadResponseSignature(sha256, "abcd", "sha256"), true);
});

test("requires every server-side dependency", () => {
  assert.throws(() => new CloudinaryMediaVerificationService({}), /upload-intent repository/);
});
