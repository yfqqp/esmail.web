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
