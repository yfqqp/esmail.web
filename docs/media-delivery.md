# Media delivery boundary

The public media URL builder lives in `apps/web/lib/media/cloudinary.mjs`.

## Supported in this phase

- Generates HTTPS Cloudinary image delivery URLs from a cloud name and a public ID.
- Uses automatic format and quality negotiation with bounded `c_limit` width transformations.
- Builds responsive `srcset` values from a fixed allowlist of breakpoints.
- Rejects traversal-like public IDs, encoded separators, query/fragment injection and unapproved widths.
- Keeps upload signing in the Node-only module `cloudinary-upload-signing.mjs`; it returns a constrained image-upload signature, fixed folder, unique public ID and `overwrite=false`.\n- Signs only an explicit allowlist of upload parameters and never returns the API secret.\n- Includes deterministic signature verification tests and unsafe-folder rejection.

## Deliberate boundaries

The signing helper creates an authorization payload only; it does not perform an upload or make Cloudinary network requests. It must remain server-only and must be called only after an authenticated media endpoint enforces the user's upload permission, rate limits, file-size/type checks and audit logging. The browser may receive the short-lived signature and API key, but never the API secret. Delete, rename and asset-management operations remain outside this phase. No Cloudinary account settings or existing assets are changed by this code.

Set `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` to the public cloud identifier when wiring the media adapter. Never place `CLOUDINARY_API_SECRET` in a browser bundle.


## Authorized upload service

`CloudinaryMediaUploadService` is the server-side application boundary for issuing direct-to-Cloudinary image upload signatures. It requires an authenticated owner, admin or editor with `media:upload`, consumes a rate-limit allowance, accepts only JPEG/PNG/WebP/AVIF up to 12 MB, fixes the upload folder and resource type, disables overwrite, and writes a metadata-only audit event before releasing the signature. It never returns the API secret. A production route must inject the real authentication, rate-limit and durable audit adapters; the service deliberately has no in-memory or permissive fallback. No upload is executed by the GitHub test suite.


Upload authorization signs the `allowed_formats` restriction (`jpg,jpeg,png,webp,avif`) in addition to the fixed folder, generated public ID, timestamp and overwrite=false. The upload service validates the declared MIME type and size before signing; the Cloudinary signature independently constrains accepted file formats. A production integration must also verify the uploaded asset response server-side before attaching it to content.


The local media preview at `/[locale]/media-preview` shares the same MIME and size policy as the server upload service. It only inspects the selected file's metadata in the browser; it does not transmit file bytes. The upload action remains disabled until production authentication, durable rate limiting, audit persistence and a server route are connected.


The signature also binds the required `CLOUDINARY_UPLOAD_PRESET`. Before enabling the production route, configure that preset in Cloudinary to enforce the same 12 MB maximum and allowed image formats on Cloudinary's side. The browser-declared size is only an early usability check and is not a trusted security boundary. The application must verify the resulting asset metadata before attaching it to a CMS document.
