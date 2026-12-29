# CMS public delivery API

The read-only public endpoint is mounted at `GET /api/content`. Its Next.js route delegates to the configured PostgreSQL runtime and returns `503 CMS_RUNTIME_UNAVAILABLE` until the deployment installs the approved server bootstrap. It never substitutes preview fixtures or local content.

## Listing

`GET /api/content?locale=en&type=project&search=tank&limit=20&cursor=0`

- `locale` is required (`ar`, `en`, `ru`).
- `type` is optional and restricted to CMS content types.
- `search` is optional and limited to 100 characters.
- `limit` defaults to 20 and is capped at 50.
- `cursor` is a bounded numeric offset cursor supplied by the repository.

Listing responses contain localized cards (title, summary, SEO metadata, cover image, tags and publication date) but omit body text and all internal identifiers, audit fields and editor metadata.

## Detail

`GET /api/content?type=project&slug=smart-tank&locale=en`

Returns the selected localized content body. The endpoint returns 404 for absent, unpublished, archived or locale-incomplete content. It never falls back to another locale.

## Security and release gates

- GET-only; all mutations are rejected.
- An explicit anonymous-safe public rate-limit adapter is mandatory.
- Query allowlist, duplicate-key rejection and strict bounds.
- No CORS headers and no credentials are required.
- Responses are `no-store` until a verified publication invalidation strategy exists.
- Unknown service errors are redacted.
- Public DTOs never include document IDs, versions, publisher/editor identifiers or audit history.

The route is mounted but deliberately fails closed until PostgreSQL bootstrap is installed. Activation requires an approved database pool, public rate limiter, reviewed migrations and backup/restore readiness.
