# CMS public delivery API

The read-only public endpoint is implemented as an injectable HTTP boundary. It is intentionally not mounted as a Next.js route until production database, session and public rate-limit adapters have been configured and reviewed.

## Listing

`GET /api/cms/public?locale=en&type=project&search=tank&limit=20&cursor=0`

- `locale` is required (`ar`, `en`, `ru`).
- `type` is optional and restricted to CMS content types.
- `search` is optional and limited to 100 characters.
- `limit` defaults to 20 and is capped at 50.
- `cursor` is an opaque numeric offset cursor supplied by the repository.

Listing responses contain localized cards (title, summary, SEO metadata, cover image, tags and publication date) but omit body text and all internal identifiers, audit fields and editor metadata.

## Detail

`GET /api/cms/public?type=project&slug=smart-tank&locale=en`

Returns the selected localized content body. The endpoint returns 404 for absent, unpublished, archived or locale-incomplete content. It never falls back to another locale.

## Security and release gates

- GET-only; all mutations are rejected.
- An explicit public rate-limit adapter is mandatory.
- Query allowlist, duplicate-key rejection and strict bounds.
- No CORS headers and no credentials are required.
- Responses are `no-store` until a verified publication invalidation strategy exists.
- Unknown service errors are redacted.
- Public DTOs never include document IDs, versions, publisher/editor identifiers or audit history.

## Runtime integration not included

This work adds the public service query and HTTP boundary, but does not create a fake database connection or mount a production route. A production route requires the approved PostgreSQL pool, trusted rate-limit adapter, migrations and backup/restore readiness.
