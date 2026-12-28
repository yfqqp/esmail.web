import { createHash, timingSafeEqual } from "node:crypto";

const FORMAT_MIME_TYPES = Object.freeze({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" });
const MAX_IMAGE_DIMENSION = 12000;
const MAX_IMAGE_PIXELS = 25_000_000;

export class MediaUploadVerificationError extends Error {
  code = "MEDIA_UPLOAD_VERIFICATION_FAILED";
  constructor(message = "The uploaded image could not be verified.") {
    super(message);
    this.name = "MediaUploadVerificationError";
  }
}
function requiredAdapter(adapter, method, label) {
  if (!adapter || typeof adapter[method] !== "function") throw new TypeError("A " + label + " adapter is required.");
}
export function verifyCloudinaryUploadResponseSignature(response, apiSecret, algorithm = "sha1") {
  if (!response || typeof response !== "object" || typeof response.public_id !== "string" || !response.public_id ||
      !(typeof response.version === "number" ? Number.isSafeInteger(response.version) && response.version > 0 : typeof response.version === "string" && /^[1-9][0-9]{0,14}$/.test(response.version)) ||
      typeof response.signature !== "string" || !["sha1", "sha256"].includes(algorithm) ||
      typeof apiSecret !== "string" || apiSecret.length < 1) return false;
  const expected = createHash(algorithm).update("public_id=" + response.public_id + "&version=" + String(Number(response.version)) + apiSecret, "utf8").digest();
  const length = algorithm === "sha1" ? 40 : 64;
  if (!new RegExp("^[a-f0-9]{" + length + "}$").test(response.signature)) return false;
  const actual = Buffer.from(response.signature, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function validPublicId(value) {
  return typeof value === "string" && /^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}
function safeCloudinaryUrl(value, cloudName, publicId, version, format) {
  if (typeof value !== "string" || value.length > 2048) return false;
  // URL normalizes an explicit default HTTPS port (:443) to an empty .port.
  // Inspect the raw authority first so policy rejects explicit ports consistently.
  const authority = /^https:\/\/([^/?#]+)/i.exec(value)?.[1];
  if (!authority || authority.includes("@") || /:\\d+$/.test(authority)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" &&
      url.username === "" && url.password === "" && url.port === "" && url.search === "" && url.hash === "" &&
      url.pathname.startsWith("/" + cloudName + "/image/upload/") &&
      url.pathname.includes("/v" + version + "/") &&
      url.pathname.endsWith("/" + publicId + "." + format);
  } catch { return false; }
}

export class CloudinaryMediaVerificationService {
  constructor({ env = process.env, uploadIntents, assetRepository, nowSeconds = () => Math.floor(Date.now() / 1000) }) {
    requiredAdapter(uploadIntents, "findByPublicId", "upload-intent repository");
    requiredAdapter(assetRepository, "completeVerifiedUpload", "verified media repository");
    this.env = env; this.uploadIntents = uploadIntents;
    this.assetRepository = assetRepository; this.nowSeconds = nowSeconds;
  }

  async verifyUploadedAsset({ publicId, response, actorId }) {
    if (!validPublicId(publicId) || !response || typeof response !== "object" || Array.isArray(response)) {
      throw new MediaUploadVerificationError("The upload response is malformed.");
    }
    const intent = await this.uploadIntents.findByPublicId(publicId);
    if (!intent || intent.publicId !== publicId || !intent.id || !intent.actorId ||
        (!actorId || actorId !== intent.actorId) || !["authorized", "verified"].includes(intent.status)) {
      throw new MediaUploadVerificationError("No matching authorized upload intent exists.");
    }
    if (intent.status === "verified") {
      if (!intent.asset) throw new MediaUploadVerificationError("The verified upload record is incomplete.");
      return intent.asset;
    }
    if (!Number.isSafeInteger(intent.expiresAt) || intent.expiresAt <= this.nowSeconds()) {
      throw new MediaUploadVerificationError("The upload authorization has expired.");
    }

    const cloudName = this.env.CLOUDINARY_CLOUD_NAME;
    const apiSecret = this.env.CLOUDINARY_API_SECRET;
    if (typeof cloudName !== "string" || !cloudName || typeof apiSecret !== "string" || apiSecret.length < 20) {
      throw new MediaUploadVerificationError("Cloudinary verification credentials are unavailable.");
    }
    const algorithm = this.env.CLOUDINARY_SIGNATURE_ALGORITHM || "sha1";
    if (!verifyCloudinaryUploadResponseSignature(response, apiSecret, algorithm)) {
      throw new MediaUploadVerificationError("Cloudinary response signature is invalid.");
    }

    const mimeType = FORMAT_MIME_TYPES[response.format];
    if (!Object.values(FORMAT_MIME_TYPES).includes(intent.mimeType) ||
        !Number.isSafeInteger(intent.sizeBytes) || intent.sizeBytes < 1 || intent.sizeBytes > 10 * 1024 * 1024 ||
        (response.public_id !== publicId && response.public_id !== (intent.folder || "qamariya/media") + "/" + publicId) || response.resource_type !== "image" ||
        !mimeType || mimeType !== intent.mimeType ||
        !Number.isSafeInteger(response.bytes) || response.bytes < 1 || response.bytes > 12 * 1024 * 1024 ||
        (Number.isSafeInteger(intent.sizeBytes) && intent.sizeBytes > 0 && response.bytes !== intent.sizeBytes) ||
        !Number.isSafeInteger(response.width) || !Number.isSafeInteger(response.height) ||
        response.width < 1 || response.height < 1 || response.width > MAX_IMAGE_DIMENSION ||
        response.height > MAX_IMAGE_DIMENSION || response.width * response.height > MAX_IMAGE_PIXELS ||
        !Number.isSafeInteger(response.version) || response.version < 1 ||
        !safeCloudinaryUrl(response.secure_url, cloudName, publicId, response.version, response.format)) {
      throw new MediaUploadVerificationError("The Cloudinary asset metadata does not match the authorized image policy.");
    }

    const asset = Object.freeze({
      publicId, providerPublicId: response.public_id, secureUrl: response.secure_url, resourceType: "image", format: response.format, mimeType,
      sizeBytes: response.bytes, width: response.width, height: response.height,
      version: Number.isSafeInteger(response.version) ? response.version : null,
      folder: intent.folder || "qamariya/media", uploadedBy: intent.actorId, verifiedAt: new Date().toISOString()
    });
    try {
      return await this.assetRepository.completeVerifiedUpload({
        intentId: intent.id, actorId: intent.actorId, publicId, asset,
        idempotencyKey: "cloudinary:" + publicId,
        auditEvent: { actorId: intent.actorId, action: "media.upload.verification_passed", provider: "cloudinary",
          publicId, mimeType, sizeBytes: response.bytes, width: response.width, height: response.height }
      });
    } catch { throw new MediaUploadVerificationError("The verified asset and audit event could not be committed atomically."); }
  }
}

export const cloudinaryVerifiedAssetPolicy = Object.freeze({
  resourceType: "image", maxBytes: 12 * 1024 * 1024, maxDimension: MAX_IMAGE_DIMENSION,
  maxPixels: MAX_IMAGE_PIXELS, formats: Object.freeze(Object.keys(FORMAT_MIME_TYPES)),
  requiresProviderSignature: true, requiresAtomicRepositoryCommit: true
});
