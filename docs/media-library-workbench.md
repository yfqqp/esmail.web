# Media library and Cloudinary ingestion

## Local multi-file workflow

The development-only route `/[locale]/media-preview` renders the media workbench in Arabic, English and Russian. It is a browser-local preparation surface, not a persisted media library.

- Select or drag up to 24 files per session; accepted MIME types are JPEG, PNG, WebP and AVIF, with a 12 MB per-file policy.
- Each file receives an independent draft, preview URL, validation result, title, alternative text and decoded image dimensions.
- Search across filename, internal title and alternative text; filter policy-compliant or rejected files; sort by newest, oldest, name or file size.
- Inspect one file at a time, edit its title and alternative text, and remove one file or clear the complete queue.
- Queue summary displays accepted/rejected counts, total local bytes and the number of valid images missing alternative text.\n- Export a versioned JSON metadata manifest for the entire queue, or only selected drafts when a selection exists. The manifest contains filenames, editorial metadata, validation state and dimensions, but deliberately excludes preview object URLs and file bytes.
- Select individual queue items with accessible checkboxes and remove several selected drafts in one action; object URLs are revoked for every removed file and the active inspector moves to a remaining item when necessary.
- Object URLs are revoked when individual files are removed, the queue is cleared, or the workbench unmounts.
- Browser-local metadata remains in local storage, while original image bytes are stored separately in IndexedDB and restored into live previews after reload. Removing assets, clearing the queue, replacing a backup or recovering a corrupt workspace also removes the corresponding stored file bytes. The upload control remains disabled. No file bytes or metadata are sent to Cloudinary.

Browser MIME/size checks are a usability aid only and are not proof of actual file contents.

## Upload authorization boundary

`CloudinaryMediaUploadService` issues direct-to-Cloudinary image upload signatures only after authentication, `media:upload` capability checks, rate limiting, metadata policy validation and a metadata-only audit event. It fixes the upload folder and resource type, disables overwrite and never returns the API secret. A production route must inject real authentication, rate-limit and upload-intent repository adapters; no permissive or in-memory fallback exists.

## Provider response verification

`CloudinaryMediaVerificationService` runs after a direct upload and before an asset can be attached to CMS content.

- Requires a matching authorized upload intent, actor and exact generated public ID.
- Verifies Cloudinary's response signature server-side using the documented SHA-1 or SHA-256 digest over the returned public ID and version, compared in constant time.
- Checks resource type, allowed format, actual byte count, expected MIME type, dimensions, pixel budget and canonical HTTPS Cloudinary delivery host/path.
- Writes a verification-passed audit event before asking the repository to atomically mark the intent verified, register the asset and write the durable completion audit record.
- Uses the public ID as an idempotency key. A previously verified intent returns its existing asset without repeating side effects.
- Does not expose Cloudinary credentials or trust a client-supplied delivery URL.

The repository adapter must implement `completeVerifiedUpload` as one database transaction covering intent state, asset record and the durable final verification audit event. The separate audit adapter records that validation passed; it is not a substitute for the atomic completion record. The upload-intent repository must implement `createAuthorizedIntent` as an atomic transaction that persists the authorization intent and its audit event before the upload signature is returned. The same repository must support lookup by public ID and atomic verified completion. The provider verifier must validate Cloudinary's signed upload response using the server-side API secret. These adapters and a production HTTP route are not implemented or connected in this branch yet.

## Mandatory Cloudinary configuration

Configure the upload preset to enforce the same 12 MB maximum, approved image formats and target folder. Do not rely on browser checks or signed parameters alone for content inspection. Verify actual provider metadata before attaching an asset to a CMS document. Never expose `CLOUDINARY_API_SECRET` to a browser bundle.

## Public delivery

The public media URL builder generates HTTPS URLs with automatic format/quality negotiation, bounded responsive widths and validated public IDs. Delete, rename and asset-management operations remain outside this phase. No Cloudinary account settings or existing assets are changed by this code.


## Alt-text quality review

The queue summary reports the percentage of policy-valid images with non-empty alternative text. The dedicated **Missing alt text** filter isolates only valid images that still need a description; rejected files remain in the separate invalid filter. The coverage percentage is based on valid images only, and is 100% when there are no valid images in the queue. This is a local editorial aid, not a publication gate or proof that the description is meaningful.


## Recoverable local metadata workspace

The development preview now autosaves a versioned, metadata-only queue snapshot in browser local storage and offers JSON backup export/import. Restored records are revalidated against the current MIME/size policy, duplicate IDs and malformed fields are rejected before replacing the current queue, and stale object URLs are never restored. Original image bytes are persisted separately in IndexedDB, keyed by stable asset ID, and reattached to restored metadata after reload so local previews remain available. Portable JSON backups deliberately remain metadata-only; importing one does not recreate original file bytes. Storage is browser/device-local, not server persistence or cross-device sync. If IndexedDB is unavailable or quota is exhausted, the current session remains usable and the workbench warns that image bytes may not survive closing the session. The local snapshot is capped at 128 KiB and 24 records. Corrupt stored data is not silently overwritten during initial recovery.


## Editorial organization: folders and tags

Each local media draft has an editable folder (default: **Unsorted**) and up to 12 unique tags (32 characters each). Folder selection narrows the visible queue; free-text search also matches folder names and tags. Folder and tag metadata are included in autosave, portable backups and metadata manifests. Older schema-version-1 backups without these fields remain compatible and restore into **Unsorted** with no tags. These are local organizational labels only; they do not create Cloudinary folders or change provider assets.


## Bulk metadata editing

When one or more queue items are selected, the workbench exposes batch metadata controls. A folder value replaces the selected assets' folder; comma-separated tags are added to each selected asset without duplicating existing tags. Existing tags are preserved, tag values are normalized, and the 12-tag per-asset limit remains enforced. Leaving both fields empty performs no change. Batch metadata is stored with the same browser-local workspace snapshot and portable backup as individual metadata. This is a local editorial convenience only; it does not upload files or persist to a server.


## Folder lifecycle

Choose a folder in the folder filter to manage it. Renaming updates every asset assigned to that folder and keeps the view on the renamed folder. Removing a folder is non-destructive: its assets are reassigned to the built-in `Unsorted` folder, never deleted. Both operations are local workspace metadata changes and are included in autosave and portable backups.


## Editorial tag lifecycle and scoped filtering

The local media workspace derives a tag index with per-tag asset usage counts and provides a dedicated tag filter alongside folder and policy filters. Selecting a tag exposes lifecycle controls: rename applies the normalized name to every matching asset and collapses duplicate values per asset; removal strips only that tag from all assets. Other folders, tags, image metadata and preview state remain unchanged. The controls are browser-local and their changes participate in autosave and portable backups; they do not rename provider-side Cloudinary metadata.


## Non-destructive backup merge

The local workbench supports both replacing the current queue from a validated metadata backup and merging a backup into the current queue. Merge validates the complete incoming backup before changing state, preserves all current drafts and their live file references, skips likely identical files using filename + byte size + last-modified timestamp, and remaps colliding IDs for distinct imported records. It rejects the operation if the combined queue would exceed the 24-item limit; no partial merge is applied. Imported records contain metadata only and therefore have no preview URL or recoverable file bytes. The identity heuristic is intentionally conservative metadata matching, not a cryptographic content hash; files with matching metadata may be treated as duplicates, while renamed copies may remain distinct. Replace remains available as an explicit separate action.


## Locale-complete media workspace labels and normalized metadata

The media workbench localizes its workspace and preview badges, section markers, default Unsorted folder label, session-unit text, search accessible name, and footer label in Arabic, English and Russian. The persisted default folder identifier remains the stable internal value Unsorted; only its visible label is localized.

Folder and tag edits are trimmed and normalized to Unicode NFC before persistence. Tag identity is case-insensitive using locale-independent lowercase comparison. Bulk tag application preserves the spelling of the first existing tag, adds only genuinely new tags, and respects the 12-tag limit. Unit and browser tests cover normalization, duplicate casing, metadata persistence, and the localized labels in all three writing directions.


## Replace an original image without rebuilding its editorial record

The inspector includes a replace-file action for the currently selected asset. A replacement must pass the same MIME and byte-size policy as a newly added image; rejected files leave the existing asset and its stored bytes untouched. A valid replacement keeps the stable asset ID and preserves title, alternative text, folder and tags, while refreshing filename, MIME type, byte size, modification time and preview dimensions. The previous object URL is revoked, the upload-session state for that asset is reset, and the replacement bytes overwrite the IndexedDB record under the same ID. The replacement is therefore restored after a page reload without orphaning the old file. This is a local browser operation and does not upload to Cloudinary.


## Restore missing original files from portable backups

Portable JSON backups intentionally contain metadata only. When an imported asset has no original bytes in the current browser, its inspector offers **Relink original file**. The selected file must pass the active image policy and match the imported record's exact MIME type and byte size. A successful relink stores the bytes in IndexedDB under the existing stable asset ID, restores its preview and upload eligibility, and preserves title, alternative text, folder, tags and recorded dimensions. A rejected or mismatched file leaves the imported record unchanged. This allows a metadata backup to be paired with separately stored originals without creating duplicate assets. Browser E2E coverage verifies relinking, metadata preservation and restoration after reload.
