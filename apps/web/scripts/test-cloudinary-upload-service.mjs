import assert from "node:assert/strict";
import test from "node:test";
import { CloudinaryMediaUploadService, MediaUploadIntentError, MediaUploadDeniedError, MediaUploadRequestError } from "../lib/media/cloudinary-upload-service.mjs";

const env = { CLOUDINARY_CLOUD_NAME: "qamariya", CLOUDINARY_API_KEY: "1234567890", CLOUDINARY_API_SECRET: "secret-" + "x".repeat(40), CLOUDINARY_UPLOAD_PRESET: "qamariya_images" };
function harness({ roles = ["editor"], authenticated = true, intentError = false, envOverride = {} } = {}) {
  const events = [];
  const service = new CloudinaryMediaUploadService({
    env: { ...env, ...envOverride },
    authorizer: { async resolvePrincipal() { return { id: "editor-1", authenticated, roles, assuranceLevel: "aal1" }; } },
    rateLimiter: { async consume(event) { events.push({ type: "rate", ...event }); } },
    uploadIntents: { async createAuthorizedIntent(input) {
      events.push({ type: "intent-transaction", ...input });
      if (intentError) throw new Error("intent database unavailable");
      return input.intent;
    } }
  });
  return { service, events };
}

test("persists an upload intent and authorization audit atomically before releasing the upload signature", async () => {
  const h = harness();
  const result = await h.service.authorizeUpload({ mimeType: "image/webp", sizeBytes: 1200 });
  assert.equal(result.overwrite, false);
  assert.match(result.uploadUrl, /image\/upload$/);
  assert.equal(h.events[0].type, "rate");
  assert.equal(h.events[1].type, "intent-transaction");
  assert.equal(h.events[1].intent.publicId, result.publicId);
  assert.equal(h.events[1].intent.id, result.publicId);
  assert.equal(h.events[1].intent.status, "authorized");
  assert.equal(h.events[1].intent.actorId, "editor-1");
  assert.equal(h.events[1].intent.expiresAt, result.timestamp + 3600);
  assert.equal(h.events[1].auditEvent.action, "media.upload.authorized");
  assert.equal(h.events[1].idempotencyKey, "cloudinary:" + result.publicId);
  assert.equal(JSON.stringify(h.events).includes(env.CLOUDINARY_API_SECRET), false);
});

test("rejects a replayed intent unless every signed authorization field matches the stored intent", async () => {
  const h = harness();
  h.service.uploadIntents.createAuthorizedIntent = async ({ intent }) => ({ ...intent, folder: "qamariya/other" });
  await assert.rejects(() => h.service.authorizeUpload({ mimeType: "image/webp", sizeBytes: 1200 }), MediaUploadIntentError);
});

test("denies unauthenticated and non-media roles before rate limiting or intent creation", async () => {
  const visitor = harness({ authenticated: false });
  await assert.rejects(() => visitor.service.authorizeUpload({ mimeType: "image/png", sizeBytes: 10 }), MediaUploadDeniedError);
  const translator = harness({ roles: ["translator"] });
  await assert.rejects(() => translator.service.authorizeUpload({ mimeType: "image/png", sizeBytes: 10 }), MediaUploadDeniedError);
  assert.equal(visitor.events.length + translator.events.length, 0);
});

test("rejects non-image MIME types, malformed payloads and files larger than 12 MB", async () => {
  const h = harness();
  for (const payload of [
    { mimeType: "application/pdf", sizeBytes: 100 }, { mimeType: "image/svg+xml", sizeBytes: 100 },
    { mimeType: "image/png", sizeBytes: 12 * 1024 * 1024 + 1 }, { mimeType: "image/png", sizeBytes: 0 },
    { mimeType: "image/png", sizeBytes: 1, publicId: "caller-controlled" }
  ]) await assert.rejects(() => h.service.authorizeUpload(payload), MediaUploadRequestError);
  assert.equal(h.events.length, 0);
});

test("fails closed when the atomic intent and audit transaction is unavailable", async () => {
  const h = harness({ intentError: true });
  await assert.rejects(() => h.service.authorizeUpload({ mimeType: "image/jpeg", sizeBytes: 1024 }), MediaUploadIntentError);
  assert.equal(h.events.length, 2);
});

test("does not issue upload signatures without server-side Cloudinary credentials", async () => {
  const h = harness({ envOverride: { CLOUDINARY_UPLOAD_PRESET: "" } });
  await assert.rejects(() => h.service.authorizeUpload({ mimeType: "image/jpeg", sizeBytes: 1024 }), MediaUploadRequestError);
  assert.equal(h.events.some((event) => event.type === "intent-transaction"), false);
});

test("requires an atomic upload-intent repository", () => {
  assert.throws(() => new CloudinaryMediaUploadService({
    env, authorizer: { resolvePrincipal() {} }, rateLimiter: { consume() {} }
  }), /atomic upload-intent repository/);
});
