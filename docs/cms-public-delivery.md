# CMS public delivery contract

## Purpose

The public site needs a read path that does not require an editor session. This contract exposes one narrowly scoped lookup: a content record by its content type, canonical slug and requested locale.

## Service boundary

Use `CmsContentService.getPublishedBySlug(type, slug, locale)` for public delivery.

- The method does not resolve an editor principal and does not require CMS read permissions.
- Type and locale must be one of the CMS-supported values.
- Slugs must be lowercase, URL-safe CMS slugs and no longer than 120 characters.
- The repository lookup is expected to return published content only.
- The service independently verifies the returned status, type, slug and requested translation. Any mismatch or missing translation returns `null`.
- Invalid route keys raise the normal `CMS_INVALID_REQUEST` service error.
- The method never falls back to drafts, review records, archived content, another locale or a fuzzy slug match.

## Repository and route responsibilities

Repository adapters must implement `getPublishedBySlug` as a parameterized exact-match query with `status = 'published'`. The service guard is defense in depth, not a substitute for repository filtering.

A future Next.js public route should:
1. Parse and validate the route parameters.
2. Call this service method.
3. Return a not-found response for `null`.
4. Apply an appropriate public cache policy only after the content invalidation strategy is implemented.
5. Never expose audit history, internal request identifiers or unpublished records.

This contract does not create or enable an HTTP route, database connection, authentication provider or production cache. Those integrations remain separate release-gated work.

## Verification

The in-memory integration suite verifies anonymous published reads, locale selection, rejection of malformed route keys and fail-closed behavior when a repository adapter returns an unpublished record.
