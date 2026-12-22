# QAMARIYA CMS domain contract

This is the persistence-neutral domain layer for the content management system. It deliberately contains no Supabase client, credentials, migrations, or production data access.

## Content model

A content document has a stable ID, a typed content category, a URL-safe slug, a lifecycle status, a monotonically increasing version, localized content, optional media metadata, tags, and editor/publication metadata.

Supported locales are Arabic (`ar`), English (`en`), and Russian (`ru`). Each translation contains a title, summary, and body. SEO title and description are optional but bounded to search-friendly lengths.

## Lifecycle and publication rules

- Drafts can be saved while translations are incomplete.
- Publishing requires all three locale translations.
- Published content must carry publication timestamp and publisher identity.
- Images require meaningful alternative text and safe HTTP(S) or same-origin URLs.
- Slugs use lowercase ASCII letters, digits, and single hyphens; path traversal and ambiguous separators are rejected.
- Updates carry an expected version. A persistence adapter must reject stale writes rather than silently overwrite another editor's changes.
- Every write must be attributable to an authenticated actor and request ID; audit events record the action and version transition.

## Authorization and service boundary

The application service resolves an authenticated principal for every operation. Roles are capability-based: owner/admin can manage and publish; editors can write and submit for review; translators can update localized content; viewers are read-only. Publishing, archiving, and audit-log access require AAL2 assurance. The role policy is a domain guard, not a replacement for server-side identity verification, database RLS, or least-privilege service credentials.

All content writes pass through `CmsContentService`. It validates content before mutation, supplies actor/request/version context to the repository, and appends an audit event after successful persistence. The repository adapter must enforce expected-version concurrency atomically.

## Persistence adapter boundary

`CmsRepository` is the only persistence port exposed to application services. A future Supabase adapter must implement the port with server-side authorization and database constraints.

## Explicitly not enabled yet

- No database adapter or Supabase SDK is connected.
- No credentials, schema migrations, production writes, or content imports are performed.
- No CMS route is exposed as an authenticated admin experience until the authentication and authorization layer is implemented and tested.
- Publication and audit persistence remain unavailable until the repository adapter exists.

## Verification

Run `npm run test:cms --workspace @qamariya/web` to execute domain tests. The tests cover valid localized drafts, unsafe slugs/assets, publication completeness, actor requirements, and translation rules.
