export interface MediaUploadRequest { mimeType: string; sizeBytes: number }
export interface MediaUploadPrincipal { id: string; authenticated: boolean; assuranceLevel?: string; roles: string[] }
export interface MediaUploadDependencies {
  env?: Record<string, string | undefined>;
  authorizer: { resolvePrincipal(): Promise<MediaUploadPrincipal | null> };
  rateLimiter: { consume(input: { actorId: string; resource: string; sizeBytes: number; maxBytes: number }): Promise<void> };
  audit: { record(event: { actorId: string; action: string; provider: string; resourceType: string; mimeType: string; sizeBytes: number; publicId: string }): Promise<void> };
}
export class MediaUploadDeniedError extends Error { code: "MEDIA_UPLOAD_DENIED" }
export class MediaUploadAuditError extends Error { code: "MEDIA_UPLOAD_AUDIT_FAILED" }
export class MediaUploadRequestError extends Error { code: "MEDIA_UPLOAD_INVALID_REQUEST" }
export class CloudinaryMediaUploadService {
  constructor(dependencies: MediaUploadDependencies);
  authorizeUpload(request: MediaUploadRequest): Promise<import("./cloudinary-upload-signing.mjs").CloudinaryUploadAuthorization>;
}
export const cloudinaryMediaUploadPolicy: Readonly<{ maxImageBytes: number; mimeTypes: readonly string[]; resourceType: "image"; folder: string; overwrite: false; requiresCloudinaryPresetLimits: true }>;
