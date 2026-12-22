export interface CloudinaryUploadAuthorizationOptions {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  uploadPreset: string;
  folder?: string;
  nowSeconds?: number;
}
export interface CloudinaryUploadAuthorization {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  publicId: string;
  uploadPreset: string;
  allowedFormats: "jpg,jpeg,png,webp,avif";
  overwrite: false;
  signature: string;
  uploadUrl: string;
}
export function createCloudinaryUploadAuthorization(options: CloudinaryUploadAuthorizationOptions): CloudinaryUploadAuthorization;
export const cloudinaryUploadPolicy: Readonly<{
  folder: string;
  resourceType: "image";
  overwrite: false;
  signatureAlgorithm: "sha1";
  signatureTtlSeconds: 3600;
}>;
