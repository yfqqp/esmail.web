# Media library workbench

## Local multi-file workflow

The development-only route `/[locale]/media-preview` renders the media workbench in Arabic, English and Russian. It is a browser-local preparation surface, not a persisted media library.

- Select or drag up to 24 files per session; accepted MIME types are JPEG, PNG, WebP and AVIF, with a 12 MB per-file policy.
- Each file receives an independent draft, preview URL, validation result, title, alternative text and decoded image dimensions.
- Search across filename, internal title and alternative text; filter policy-compliant or rejected files; sort by newest, oldest, name or file size.
- Inspect one file at a time, edit its title and alternative text, and remove one file or clear the complete queue.
- Object URLs are revoked when individual files are removed, the queue is cleared, or the workbench unmounts.
- Queue totals distinguish valid and invalid files in the model; browser-only drafts are not persisted.
- The upload control remains disabled. No file bytes or metadata are sent to Cloudinary.

The browser MIME/size check is a usability aid only. Server-side validation, authenticated authorization, rate limiting, durable audit storage, Cloudinary preset restrictions and post-upload asset verification remain mandatory before uploads can be enabled.

## Upload service boundary

`CloudinaryMediaUploadService` is the server-side application boundary for issuing direct-to-Cloudinary image upload signatures. It requires an authenticated principal with `media:upload`, consumes a rate-limit allowance, accepts only JPEG/PNG/WebP/AVIF up to 12 MB, fixes the upload folder and resource type, disables overwrite, and writes a metadata-only audit event before releasing the signature. It never returns the API secret. A production route must inject real authentication, rate-limit and durable audit adapters; the service deliberately has no in-memory or permissive fallback.

The signing helper creates an authorization payload only; it does not perform an upload or make Cloudinary network requests. Configure the Cloudinary preset to enforce the same 12 MB maximum and allowed formats. The application must verify uploaded asset metadata server-side before attaching an asset to a CMS document.

## Public delivery

The public media URL builder generates HTTPS URLs with automatic format/quality negotiation, bounded responsive widths and validated public IDs. Never expose `CLOUDINARY_API_SECRET` to a browser bundle. Delete, rename and asset-management operations remain outside this phase. No Cloudinary account settings or existing assets are changed by this code.
