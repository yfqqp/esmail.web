# Media delivery boundary

The public media URL builder lives in `apps/web/lib/media/cloudinary.mjs`.

## Supported in this phase

- Generates HTTPS Cloudinary image delivery URLs from a cloud name and a public ID.
- Uses automatic format and quality negotiation with bounded `c_limit` width transformations.
- Builds responsive `srcset` values from a fixed allowlist of breakpoints.
- Rejects traversal-like public IDs, encoded separators, query/fragment injection and unapproved widths.
- Does not expose API secrets or create upload signatures.

## Deliberate boundaries

This is a URL-generation utility, not an upload integration. It does not upload, delete, rename, sign, or change assets in Cloudinary. Those operations remain behind the later authenticated media service and require server-only Cloudinary credentials. No Cloudinary account settings or existing assets are changed by this code.

Set `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` to the public cloud identifier when wiring the media adapter. Never place `CLOUDINARY_API_SECRET` in a browser bundle.
