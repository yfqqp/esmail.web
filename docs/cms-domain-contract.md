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

All content writes pass through `CmsContentService`. It validates content before mutation, supplies actor/request/version context to the repository, and uses `updateWithAudit` so a persistence adapter can commit the content mutation and its audit event in one database transaction. A service-level version check provides an early conflict response; the adapter must still enforce expected-version concurrency atomically to close races between concurrent requests. Audit reads are restricted to AAL2 principals and bounded to 100 events per request.

## Persistence adapter boundary

`CmsRepository` is the only persistence port exposed to application services. A future Supabase adapter must implement the port with server-side authorization and database constraints.

## Explicitly not enabled yet

- No database adapter or Supabase SDK is connected.
- No credentials, schema migrations, production writes, or content imports are performed.
- No CMS route is exposed as an authenticated admin experience until the authentication and authorization layer is implemented and tested.
- Publication and audit persistence remain unavailable until the repository adapter exists.

## Verification

Run `npm run test:cms --workspace @qamariya/web` for content-schema and role-policy tests, and `npm run test:cms-service --workspace @qamariya/web` for service-level authorization, optimistic concurrency, publication/archive transitions, audit coupling, and request validation. The repository adapter is not implemented yet; atomicity is a required adapter contract, not a claim about a live database.


## Draft creation and mutation boundaries

- New content enters through `CmsContentService.createDraft`. The service forces draft status, version 1, and server-derived editor metadata; callers cannot choose publisher metadata.
- The repository adapter must implement `createWithAudit` as one database transaction, just like `updateWithAudit`. Content creation and its `created` audit event must commit or roll back together.
- The adapter must enforce unique content IDs and unique slugs within the applicable content type/locale scope. It must also enforce request-ID idempotency so a retried mutation cannot create duplicate content or duplicate audit records.
- Draft updates accept only `slug`, `translations`, `coverImage` and `tags`. IDs, type, status, version, timestamps, actor and publication metadata are server-owned and rejected if supplied.
- The service performs early optimistic-version checks; the future database adapter must still perform compare-and-swap on `expectedVersion` inside the same transaction that writes content and audit.
- This remains an application/domain contract. There is no database adapter, authenticated admin API, or live persistence in this phase.


## Editorial review lifecycle

The application service enforces an explicit editorial gate:

1. Authors create and edit content in `draft`.
2. A principal with `content:review` submits a draft. All three locale translations must pass validation before the status changes to `review`.
3. A reviewer with `content:publish` and AAL2 can publish only content already in `review`; publishing a draft directly is rejected.
4. An author with `content:write` may withdraw an item from review back to `draft`.
5. Restoring archived content requires the archive capability at AAL2 and returns it to `draft`, never directly to published.

Each transition uses the same atomic `updateWithAudit` repository contract and optimistic expected-version check. The repository adapter must enforce compare-and-swap and write the audit event in the same database transaction. A service-level pre-read is not sufficient to prevent concurrent writes.


## Immutable version history and restore

The repository exposes bounded version listing and exact-version lookup. Restoring a historical snapshot never rewinds the live version counter: it validates the snapshot, creates a new draft at `current.version + 1`, clears publication metadata, and records the source version in the audit event. The persistence adapter must atomically preserve the pre-update snapshot, write the new document, append the audit event, and enforce the expected version in one transaction. Version rows are immutable; the service does not offer update or delete operations for them.


## Editorial workbench preview

The development-only `/[locale]/cms-preview` route provides a complete interaction prototype for the editorial workflow: localized content inventory, search across translations, type/status/language filters, pagination, translation completeness, draft creation, translation editing, archived-content restoration, and submission-to-review validation. Its seeded records and activity feed live only in browser memory. The UI explicitly marks itself as preview data, has no server persistence, and does not expose a publish control. Production smoke tests assert that the route returns 404.

The workbench's pure model is independently tested for filtering, pagination, status summaries, immutable localized edits, published-to-draft transitions, field allowlists, content limits, and the all-locale review gate. It is not an authentication surface or a replacement for `CmsContentService`; the production UI must call authenticated server routes and the transactional repository adapter.


## Atomic bulk import contract

The CMS service accepts portable JSON import batches of 1–50 records and at most 2 MB. It validates every record before any repository write, rejects duplicate IDs and duplicate slugs within a content type, strips publication state, and creates every imported record as a new draft owned by the authenticated actor. A single request ID is attached to each generated audit event. The repository must implement `createManyWithAudit` as one database transaction: all records, initial version snapshots, and audit events commit together or none do. Storage must additionally enforce global ID/slug uniqueness and request idempotency; application-level preflight checks are not a substitute for database constraints. This contract does not claim that a persistent adapter or import API route is deployed.


### URL validation hardening

Same-origin asset paths reject protocol-relative paths, encoded forward/back slashes, malformed percent escapes, and decoded dot segments. Absolute asset URLs must use HTTP(S) without embedded credentials. This is URL-shape validation only; an authenticated media service must still verify that an uploaded asset belongs to the configured Cloudinary account before CMS attachment.


## CMS content quality analysis

The editorial preview includes a deterministic, read-only quality report for Arabic, English and Russian content. Required title, summary and body omissions are blockers; missing dedicated SEO metadata and tags are recommendations; short copy and long titles are flagged as editorial warnings. Cover images require descriptive alternative text. Scores are heuristic indicators, not a publication authorization: the production publish transition must still use the server-side validation, authenticated actor and AAL2 policy. The report runs locally against the current workspace and does not transmit content.


## Idempotent write contract

Repository implementations must scope idempotency records to the operation, authenticated actor and request ID. A request ID is bound to a deterministic fingerprint of the complete mutation payload (including the audit draft and expected version). Replaying the same actor/request/payload returns the original committed result without creating another version or audit event. Reusing the request ID with a different payload returns `CMS_IDEMPOTENCY_CONFLICT` and must not mutate content, versions or audit history. The same request ID from another actor is a separate key and must never replay another actor's result.

The in-memory reference repository implements this contract for create, bulk create and update operations. Production adapters must enforce the same behavior transactionally using a unique idempotency key and payload fingerprint; process-local maps are not a production substitute.
