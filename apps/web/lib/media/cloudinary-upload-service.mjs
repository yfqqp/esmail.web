import { hasCmsCapability } from "../cms/permissions.mjs";
import { createCloudinaryUploadAuthorization } from "./cloudinary-upload-signing.mjs";

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export class MediaUploadDeniedError extends Error {
  code = "MEDIA_UPLOAD_DENIED";
  constructor() { super("Media upload requires an authenticated media-capable principal."); this.name = "MediaUploadDeniedError"; }
}
export class MediaUploadAuditError extends Error {
  code = "MEDIA_UPLOAD_AUDIT_FAILED";
  constructor() { super("Media upload authorization could not be audited; no signature was released."); this.name = "MediaUploadAuditError"; }
}
export class MediaUploadRequestError extends Error {
  code = "MEDIA_UPLOAD_INVALID_REQUEST";
  constructor(message) { super(message); this.name = "MediaUploadRequestError"; }
}

function normalizeUploadRequest(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some((key) => !["mimeType", "sizeBytes"].includes(key))) {
    throw new MediaUploadRequestError("A valid image upload request is required.");
  }
  if (!ALLOWED_MIME_TYPES.has(value.mimeType)) throw new MediaUploadRequestError("Only JPEG, PNG, WebP and AVIF images are accepted.");
  if (!Number.isSafeInteger(value.sizeBytes) || value.sizeBytes < 1 || value.sizeBytes > MAX_IMAGE_BYTES) {
    throw new MediaUploadRequestError("Image size must be between 1 byte and 12 MB.");
  }
  return { mimeType: value.mimeType, sizeBytes: value.sizeBytes };
}

export class CloudinaryMediaUploadService {
  constructor({ env = process.env, authorizer, rateLimiter, audit }) {
    if (!authorizer || typeof authorizer.resolvePrincipal !== "function") throw new TypeError("An authenticated media authorizer is required.");
    if (!rateLimiter || typeof rateLimiter.consume !== "function") throw new TypeError("A media upload rate limiter is required.");
    if (!audit || typeof audit.record !== "function") throw new TypeError("A media audit writer is required.");
    this.env = env;
    this.authorizer = authorizer;
    this.rateLimiter = rateLimiter;
    this.audit = audit;
  }

  async authorizeUpload(value) {
    const input = normalizeUploadRequest(value);
    const principal = await this.authorizer.resolvePrincipal();
    if (!principal || !hasCmsCapability(principal, "media:upload")) throw new MediaUploadDeniedError();
    await this.rateLimiter.consume({ actorId: principal.id, resource: "cloudinary-image-upload", maxBytes: MAX_IMAGE_BYTES });
    let authorization;
    try {
      authorization = createCloudinaryUploadAuthorization({
        cloudName: this.env.CLOUDINARY_CLOUD_NAME,
        apiKey: this.env.CLOUDINARY_API_KEY,
        apiSecret: this.env.CLOUDINARY_API_SECRET,
        folder: this.env.CLOUDINARY_UPLOAD_FOLDER || "qamariya/media"
      });
    } catch {
      throw new MediaUploadRequestError("Cloudinary server credentials are not configured.");
    }
    try {
      await this.audit.record({
        actorId: principal.id,
        action: "media.upload.authorized",
        provider: "cloudinary",
        resourceType: "image",
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        publicId: authorization.publicId
      });
    } catch {
      throw new MediaUploadAuditError();
    }
    return authorization;
  }
}

export const cloudinaryMediaUploadPolicy = Object.freeze({
  maxImageBytes: MAX_IMAGE_BYTES,
  mimeTypes: Object.freeze([...ALLOWED_MIME_TYPES]),
  resourceType: "image",
  folder: "qamariya/media",
  overwrite: false
});
