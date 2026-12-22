import assert from "node:assert/strict";
import test from "node:test";
import { buildCloudinaryImageUrl, buildCloudinaryResponsiveImage } from "../lib/media/cloudinary.mjs";

test("builds a fixed-width, automatically optimized Cloudinary URL", () => {
  assert.equal(
    buildCloudinaryImageUrl({ cloudName: "qamariya", publicId: "portfolio/profile", width: 960 }),
    "https://res.cloudinary.com/qamariya/image/upload/f_auto,q_auto,c_limit,w_960/portfolio/profile"
  );
});

test("encodes public ID path segments without changing their boundaries", () => {
  const url = buildCloudinaryImageUrl({ cloudName: "qamariya", publicId: "portfolio/my portrait", width: 640 });
  assert.ok(url.endsWith("/portfolio/my%20portrait"));
});

test("creates a deduplicated responsive srcset", () => {
  const image = buildCloudinaryResponsiveImage({
    cloudName: "qamariya", publicId: "portfolio/profile", widths: [960, 320, 640, 640], sizes: "(max-width: 700px) 100vw, 50vw"
  });
  assert.equal(image.width, 960);
  assert.match(image.srcSet, /320w, .*640w, .*960w/);
  assert.equal(image.src, "https://res.cloudinary.com/qamariya/image/upload/f_auto,q_auto,c_limit,w_960/portfolio/profile");
});

test("rejects invalid cloud names, path traversal, query injection and unapproved widths", () => {
  assert.throws(() => buildCloudinaryImageUrl({ cloudName: "qamariya.evil", publicId: "image", width: 640 }));
  for (const publicId of ["../secret", "folder/../secret", "/absolute", "folder\\secret", "image?e=1", "image%2fsecret"]) {
    assert.throws(() => buildCloudinaryImageUrl({ cloudName: "qamariya", publicId, width: 640 }));
  }
  assert.throws(() => buildCloudinaryImageUrl({ cloudName: "qamariya", publicId: "image", width: 999 }));
});

test("rejects malformed responsive configuration", () => {
  assert.throws(() => buildCloudinaryResponsiveImage({ cloudName: "qamariya", publicId: "image", widths: [] }));
  assert.throws(() => buildCloudinaryResponsiveImage({ cloudName: "qamariya", publicId: "image", sizes: "<script>" }));
});
