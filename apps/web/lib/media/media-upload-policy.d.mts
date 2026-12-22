export const MEDIA_UPLOAD_MAX_BYTES: number;
export const MEDIA_UPLOAD_MIME_TYPES: readonly string[];
export type MediaUploadValidation =
  | { valid: true; mimeType: string; sizeBytes: number }
  | { valid: false; reason: "invalid_request" | "unsupported_type" | "invalid_size" };
export function validateMediaUploadMetadata(value: unknown): MediaUploadValidation;
