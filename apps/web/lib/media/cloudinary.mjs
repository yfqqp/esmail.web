const DEFAULT_WIDTHS = Object.freeze([320, 480, 640, 768, 960, 1200, 1600]);
const ALLOWED_WIDTHS = new Set(DEFAULT_WIDTHS);

function validateCloudName(cloudName) {
  if (typeof cloudName !== "string" || !/^[a-z0-9][a-z0-9_-]{1,63}$/i.test(cloudName)) {
    throw new TypeError("A valid Cloudinary cloud name is required.");
  }
}

function validatePublicId(publicId) {
  if (typeof publicId !== "string" || publicId.length === 0 || publicId.length > 240) {
    throw new TypeError("A Cloudinary public ID is required.");
  }
  if (publicId.startsWith("/") || publicId.includes("\\") || /[?#%\u0000-\u001f]/.test(publicId)) {
    throw new TypeError("Cloudinary public ID contains an unsafe character.");
  }
  const segments = publicId.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    throw new TypeError("Cloudinary public ID contains an unsafe path segment.");
  }
}

function encodePublicId(publicId) {
  return publicId.split("/").map(encodeURIComponent).join("/");
}

export function buildCloudinaryImageUrl({ cloudName, publicId, width, quality = "auto", format = "auto" }) {
  validateCloudName(cloudName);
  validatePublicId(publicId);
  if (!ALLOWED_WIDTHS.has(width)) throw new RangeError("Image width must use an approved responsive breakpoint.");
  if (quality !== "auto" || format !== "auto") throw new TypeError("Only automatic quality and format negotiation are supported.");

  return "https://res.cloudinary.com/" + cloudName + "/image/upload/f_auto,q_auto,c_limit,w_" + width + "/" + encodePublicId(publicId);
}

export function buildCloudinaryResponsiveImage({ cloudName, publicId, widths = DEFAULT_WIDTHS, sizes = "100vw" }) {
  if (!Array.isArray(widths) || widths.length === 0 || widths.some((width) => !ALLOWED_WIDTHS.has(width))) {
    throw new RangeError("Responsive widths must be a non-empty list of approved breakpoints.");
  }
  if (typeof sizes !== "string" || sizes.length > 160 || /[<>]/.test(sizes)) {
    throw new TypeError("A valid responsive sizes expression is required.");
  }
  const uniqueWidths = [...new Set(widths)].sort((a, b) => a - b);
  const srcSet = uniqueWidths.map((width) => buildCloudinaryImageUrl({ cloudName, publicId, width }) + " " + width + "w").join(", ");
  const largest = uniqueWidths[uniqueWidths.length - 1];
  return {
    src: buildCloudinaryImageUrl({ cloudName, publicId, width: largest }),
    srcSet,
    sizes,
    width: largest
  };
}

export const cloudinaryImageWidths = DEFAULT_WIDTHS;
