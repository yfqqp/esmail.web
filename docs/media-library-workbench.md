# Media library and delivery boundary

## Local media workbench

The development-only route `/[locale]/media-preview` renders `MediaLibraryWorkbench` in Arabic, English and Russian. The workbench provides:

- File selection and drag-and-drop for JPEG, PNG, WebP and AVIF.
- A local object-URL image preview, with intrinsic pixel dimensions when the browser can decode it.
- Metadata review (filename, MIME type, size and modified date).
- Editable local title and alternative text fields, including a reminder when alternative text is empty.
- Explicit clear/reset behavior and object-URL cleanup when a selection changes or the component unmounts.
- A responsive two-column inspection layout that collapses to one column on smaller screens.
- A disabled upload control. No selected file bytes, metadata, title or alternative text are transmitted or persisted.

The browser-side MIME/size check is a usability aid, not a security boundary. Server-side validation, authenticated authorization, rate limiting, durable audit storage, Cloudinary preset restrictions and post-upload asset verification remain mandatory before uploads can be enabled.

## Upload service boundary

`CloudinaryMediaUploadService` is the server-side application boundary for issuing direct-to-Cloudinary image upload signatures. It requires an authenticated owner, admin or editor with `media:upload`, consumes a rate-limit allowance, accepts only JPEG/PNG/WebP/AVIF up to 12 MB, fixes the upload folder and resource type, disables overwrite, and writes a metadata-only audit event before releasing the signature. It never returns the API secret. A production route must inject real authentication, rate-limit and durable audit adapters; the service deliberately has no in-memory or permissive fallback.

The signing helper creates an authorization payload only; it does not perform an upload or make Cloudinary network requests. It signs the `allowed_formats` restriction (`jpg,jpeg,png,webp,avif`), fixed folder, generated public ID, timestamp, required upload preset and `overwrite=false`. Configure the Cloudinary preset to enforce the same 12 MB maximum and allowed formats. The application must verify uploaded asset metadata server-side before attaching an asset to a CMS document.

## Public delivery

The public media URL builder lives in `apps/web/lib/media/cloudinary.mjs`. It generates HTTPS URLs with automatic format/quality negotiation, bounded responsive widths and validated public IDs. Never expose `CLOUDINARY_API_SECRET` to a browser bundle. Delete, rename and asset-management operations remain outside this phase. No Cloudinary account settings or existing assets are changed by this code.
