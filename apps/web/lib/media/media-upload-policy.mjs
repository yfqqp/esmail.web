export const MEDIA_UPLOAD_MAX_BYTES = 12 * 1024 * 1024;
export const MEDIA_UPLOAD_MIME_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export function validateMediaUploadMetadata(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some((key) => !["mimeType", "sizeBytes"].includes(key))) {
    return Object.freeze({ valid: false, reason: "invalid_request" });
  }
  if (!MEDIA_UPLOAD_MIME_TYPES.includes(value.mimeType)) return Object.freeze({ valid: false, reason: "unsupported_type" });
  if (!Number.isSafeInteger(value.sizeBytes) || value.sizeBytes < 1 || value.sizeBytes > MEDIA_UPLOAD_MAX_BYTES) {
    return Object.freeze({ valid: false, reason: "invalid_size" });
  }
  return Object.freeze({ valid: true, mimeType: value.mimeType, sizeBytes: value.sizeBytes });
}
