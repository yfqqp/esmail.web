# QAMARIYA CMS workbench preview

The editorial workbench is an isolated development-only interface at `/[locale]/cms-preview` for `ar`, `en`, and `ru`.

## Included in the preview

- Content overview counts for drafts, review, published, archived, and incomplete translations.
- Search across localized titles, summaries, body text, slugs, IDs, and tags.
- Filters by lifecycle state, content type, and locale, with deterministic pagination.
- Localized translation editing with field-size limits, per-field character counters, unsaved-change state, and discard controls.\n- Live rendered content preview and search-result snippet that update while typing, including SEO title/description length indicators.
- Draft submission to review only when all three locales have title, summary, and body.
- Review rejection back to draft, archive, and restore-from-archive preview transitions.
- Version increments and clearing publication metadata when a published item is edited or archived.

## Explicit boundary

This workbench uses in-memory sample records. Refreshing the page resets edits. It does not authenticate users, call the CMS application service, persist content, create audit events, publish content, or access Supabase. The route returns 404 outside development. The lifecycle actions here are UI/domain previews only; production actions must go through the authenticated CMS service with server-resolved identity, permission checks, AAL2 where required, optimistic concurrency, and atomic content-plus-audit persistence.

## Verification

Run `npm run test:cms-workbench --workspace @qamariya/web` for the preview model lifecycle and filtering tests. The browser-facing preview is exercised through the development-only route during local review; the live preview is client-side and never sends content to a server. Run `npm run design-check --workspace @qamariya/web` for contrast and touch-target gates. The production smoke test verifies that the preview route is not exposed.


## Non-destructive workspace backup merge

The local CMS workspace can merge a validated backup without replacing current records or the selected document. Records sharing both an ID and slug are skipped as duplicates. ID or slug collisions are remapped rather than overwritten. Imported records always become fresh drafts with publication metadata cleared; validated version snapshots are retained under the remapped ID. The merge is atomic: malformed backups, invalid current workspaces, document-limit overflow, or serialization-size overflow reject the whole operation. This remains browser-local and does not write to a remote CMS service.
