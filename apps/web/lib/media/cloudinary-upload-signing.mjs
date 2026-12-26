import { createHash, randomUUID } from "node:crypto";

const DEFAULT_FOLDER = "qamariya/media";
const MAX_SECRET_LENGTH = 512;

function requiredString(value, label, min = 1, max = 256) {
  if (typeof value !== "string" || value.length < min || value.length > max || value.trim() !== value) {
    throw new TypeError(label + " is invalid.");
  }
  return value;
}

function safeFolder(value) {
  requiredString(value, "Cloudinary folder", 1, 120);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_/-]*$/.test(value) || value.includes("//") || value.split("/").some((part) => part === "." || part === "..")) {
    throw new TypeError("Cloudinary folder contains an unsafe path.");
  }
  return value.replace(/^\/+|\/+$/g, "");
}

function signUploadParameters(parameters, apiSecret, algorithm) {
  const serialized = Object.keys(parameters)
    .sort()
    .map((key) => key + "=" + parameters[key])
    .join("&");
  return createHash(algorithm).update(serialized + apiSecret, "utf8").digest("hex");
}

/**
 * Create a short-lived, upload-only authorization payload.
 * This module must only be imported by server-side code.
 */
export function createCloudinaryUploadAuthorization({
  cloudName,
  apiKey,
  apiSecret,
  uploadPreset,
  folder = DEFAULT_FOLDER,
  signatureAlgorithm = "sha1",
  nowSeconds = Math.floor(Date.now() / 1000)
}) {
  requiredString(cloudName, "Cloudinary cloud name", 2, 64);
  if (!/^[a-z0-9][a-z0-9_-]+$/i.test(cloudName)) throw new TypeError("Cloudinary cloud name is invalid.");
  requiredString(apiKey, "Cloudinary API key", 4, 128);
  requiredString(apiSecret, "Cloudinary API secret", 20, MAX_SECRET_LENGTH);
  requiredString(uploadPreset, "Cloudinary upload preset", 1, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(uploadPreset)) throw new TypeError("Cloudinary upload preset is invalid.");
  if (!["sha1", "sha256"].includes(signatureAlgorithm)) throw new TypeError("Cloudinary signature algorithm must be SHA-1 or SHA-256.");
  if (!Number.isSafeInteger(nowSeconds) || nowSeconds <= 0) throw new TypeError("A valid server timestamp is required.");

  const timestamp = nowSeconds;
  const publicId = "asset-" + randomUUID();
  const parameters = Object.freeze({
    folder: safeFolder(folder),
    overwrite: "false",
    public_id: publicId,
    upload_preset: uploadPreset,
    allowed_formats: "jpg,jpeg,png,webp,avif",
    timestamp: String(timestamp)
  });

  return Object.freeze({
    cloudName,
    apiKey,
    timestamp,
    folder: parameters.folder,
    publicId,
    uploadPreset: parameters.upload_preset,
    allowedFormats: parameters.allowed_formats,
    overwrite: false,
    signature: signUploadParameters(parameters, apiSecret, signatureAlgorithm),
    signatureAlgorithm,
    uploadUrl: "https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload"
  });
}

export const cloudinaryUploadPolicy = Object.freeze({
  folder: DEFAULT_FOLDER,
  resourceType: "image",
  overwrite: false,
  signatureAlgorithms: Object.freeze(["sha1", "sha256"]),
  signatureTtlSeconds: 3600
});
