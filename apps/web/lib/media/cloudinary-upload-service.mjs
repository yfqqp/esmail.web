import { hasCmsCapability } from "../cms/permissions.mjs";
import { createCloudinaryUploadAuthorization } from "./cloudinary-upload-signing.mjs";
import { MEDIA_UPLOAD_MAX_BYTES, MEDIA_UPLOAD_MIME_TYPES, validateMediaUploadMetadata } from "./media-upload-policy.mjs";

export class MediaUploadDeniedError extends Error {
  code = "MEDIA_UPLOAD_DENIED";
  constructor() { super("Media upload requires an authenticated media-capable principal."); this.name = "MediaUploadDeniedError"; }
}
export class MediaUploadIntentError extends Error {
  code = "MEDIA_UPLOAD_INTENT_COMMIT_FAILED";
  constructor() { super("The upload intent and audit event could not be committed; no signature was released."); this.name = "MediaUploadIntentError"; }
}
export class MediaUploadRequestError extends Error {
  code = "MEDIA_UPLOAD_INVALID_REQUEST";
  constructor(message) { super(message); this.name = "MediaUploadRequestError"; }
}

function normalizeUploadRequest(value) {
  const result = validateMediaUploadMetadata(value);
  if (!result.valid) throw new MediaUploadRequestError("The image does not meet the upload policy: " + result.reason + ".");
  return { mimeType: result.mimeType, sizeBytes: result.sizeBytes };
}

export class CloudinaryMediaUploadService {
  constructor({ env = process.env, authorizer, rateLimiter, uploadIntents }) {
    if (!authorizer || typeof authorizer.resolvePrincipal !== "function") throw new TypeError("An authenticated media authorizer is required.");
    if (!rateLimiter || typeof rateLimiter.consume !== "function") throw new TypeError("A media upload rate limiter is required.");
    if (!uploadIntents || typeof uploadIntents.createAuthorizedIntent !== "function") throw new TypeError("An atomic upload-intent repository is required.");
    this.env = env;
    this.authorizer = authorizer;
    this.rateLimiter = rateLimiter;
    this.uploadIntents = uploadIntents;
  }

  async authorizeUpload(value) {
    const input = normalizeUploadRequest(value);
    const principal = await this.authorizer.resolvePrincipal();
    if (!principal || !hasCmsCapability(principal, "media:upload")) throw new MediaUploadDeniedError();
    await this.rateLimiter.consume({ actorId: principal.id, resource: "cloudinary-image-upload", sizeBytes: input.sizeBytes, maxBytes: MEDIA_UPLOAD_MAX_BYTES });
    let authorization;
    try {
      authorization = createCloudinaryUploadAuthorization({
        cloudName: this.env.CLOUDINARY_CLOUD_NAME,
        apiKey: this.env.CLOUDINARY_API_KEY,
        apiSecret: this.env.CLOUDINARY_API_SECRET,
        uploadPreset: this.env.CLOUDINARY_UPLOAD_PRESET,
        folder: this.env.CLOUDINARY_UPLOAD_FOLDER || "qamariya/media",
        signatureAlgorithm: this.env.CLOUDINARY_SIGNATURE_ALGORITHM || "sha1"
      });
    } catch {
      throw new MediaUploadRequestError("Cloudinary server credentials are not configured.");
    }
    const intent = Object.freeze({
      id: authorization.publicId,
      publicId: authorization.publicId,
      actorId: principal.id,
      status: "authorized",
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      folder: authorization.folder,
      createdAt: authorization.timestamp,
      expiresAt: authorization.timestamp + 3600
    });
    const auditEvent = Object.freeze({
      actorId: principal.id,
      action: "media.upload.authorized",
      provider: "cloudinary",
      resourceType: "image",
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      publicId: authorization.publicId
    });
    try {
      const stored = await this.uploadIntents.createAuthorizedIntent({
        intent,
        auditEvent,
        idempotencyKey: "cloudinary:" + authorization.publicId
      });
      if (!stored || stored.publicId !== authorization.publicId || stored.id !== authorization.publicId || stored.actorId !== principal.id || stored.status !== "authorized" || stored.mimeType !== input.mimeType || stored.sizeBytes !== input.sizeBytes || stored.folder !== authorization.folder || stored.createdAt !== authorization.timestamp || stored.expiresAt !== authorization.timestamp + 3600) {
        throw new Error("Upload intent was not durably created.");
      }
    } catch {
      throw new MediaUploadIntentError();
    }
    return authorization;
  }
}

export const cloudinaryMediaUploadPolicy = Object.freeze({
  maxImageBytes: MEDIA_UPLOAD_MAX_BYTES,
  mimeTypes: MEDIA_UPLOAD_MIME_TYPES,
  resourceType: "image",
  folder: "qamariya/media",
  overwrite: false,
  requiresCloudinaryPresetLimits: true
});
