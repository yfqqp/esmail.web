import assert from "node:assert/strict";
import test from "node:test";
import { CloudinaryMediaUploadService, MediaUploadAuditError, MediaUploadDeniedError, MediaUploadRequestError } from "../lib/media/cloudinary-upload-service.mjs";

const env = { CLOUDINARY_CLOUD_NAME: "qamariya", CLOUDINARY_API_KEY: "1234567890", CLOUDINARY_API_SECRET: "secret-" + "x".repeat(40), CLOUDINARY_UPLOAD_PRESET: "qamariya_images" };
function harness({ roles = ["editor"], authenticated = true, auditError = false, envOverride = {} } = {}) {
  const events = [];
  const service = new CloudinaryMediaUploadService({
    env: { ...env, ...envOverride },
    authorizer: { async resolvePrincipal() { return { id: "editor-1", authenticated, roles }; } },
    rateLimiter: { async consume(event) { events.push({ type: "rate", ...event }); } },
    audit: { async record(event) { if (auditError) throw new Error("audit down"); events.push({ type: "audit", ...event }); } }
  });
  return { service, events };
}

test("issues an upload-only signature after permission, rate-limit and metadata audit checks", async () => {
  const h = harness();
  const result = await h.service.authorizeUpload({ mimeType: "image/webp", sizeBytes: 1200 });
  assert.equal(result.overwrite, false);
  assert.match(result.uploadUrl, /image\/upload$/);
  assert.equal(h.events[0].type, "rate");
  assert.equal(h.events[1].type, "audit");
  assert.equal(h.events[1].publicId, result.publicId);
  assert.equal(JSON.stringify(h.events).includes(env.CLOUDINARY_API_SECRET), false);
});

test("denies unauthenticated and non-media roles before rate limiting", async () => {
  const visitor = harness({ authenticated: false });
  await assert.rejects(() => visitor.service.authorizeUpload({ mimeType: "image/png", sizeBytes: 10 }), MediaUploadDeniedError);
  const translator = harness({ roles: ["translator"] });
  await assert.rejects(() => translator.service.authorizeUpload({ mimeType: "image/png", sizeBytes: 10 }), MediaUploadDeniedError);
  assert.equal(visitor.events.length + translator.events.length, 0);
});

test("rejects non-image MIME types, malformed payloads and files larger than 12 MB", async () => {
  const h = harness();
  for (const payload of [
    { mimeType: "application/pdf", sizeBytes: 100 },
    { mimeType: "image/svg+xml", sizeBytes: 100 },
    { mimeType: "image/png", sizeBytes: 12 * 1024 * 1024 + 1 },
    { mimeType: "image/png", sizeBytes: 0 },
    { mimeType: "image/png", sizeBytes: 1, publicId: "caller-controlled" }
  ]) await assert.rejects(() => h.service.authorizeUpload(payload), MediaUploadRequestError);
  assert.equal(h.events.length, 0);
});

test("fails closed when audit storage is unavailable", async () => {
  const h = harness({ auditError: true });
  await assert.rejects(() => h.service.authorizeUpload({ mimeType: "image/jpeg", sizeBytes: 1024 }), MediaUploadAuditError);
  assert.equal(h.events.length, 1);
});

test("does not issue upload signatures without server-side Cloudinary credentials", async () => {
  const h = harness({ envOverride: { CLOUDINARY_UPLOAD_PRESET: "" } });
  await assert.rejects(() => h.service.authorizeUpload({ mimeType: "image/jpeg", sizeBytes: 1024 }), MediaUploadRequestError);
});
