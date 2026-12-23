# PostgreSQL CMS repository and runtime

The CMS has a PostgreSQL repository in `apps/web/lib/cms/postgres-repository.mjs`,
a base schema migration at `apps/web/db/migrations/202612230001_qamariya_cms.sql`,
and a runtime composition factory in `apps/web/lib/cms/postgres-runtime.ts`.

## Transaction guarantees

- Document creation, initial version, audit event and idempotency result commit together.
- Bulk imports of up to 50 records run in one transaction; one failed insert rolls back the batch.
- Updates lock the content row, compare the expected version, then write the document, immutable version snapshot, audit event and idempotency result in one transaction.
- Idempotency is keyed by actor, operation and request ID. The row is locked before checking the payload fingerprint; a replay returns the prior result and a changed payload is rejected.
- Unique type/slug and content ID violations are normalized to validation responses.
- All SQL values are parameterized. Search and pagination filters are bounded.

## Database security hardening

The follow-up migration `202612230003_qamariya_security_hardening.sql` enables
row-level security on all CMS and AI persistence tables and deliberately creates
no client-facing policies. Direct `anon` and `authenticated` access is revoked;
the reviewed server-side `service_role` is the only application role granted
table access. CMS audit rows are append-only: the service role receives only
SELECT/INSERT, and a database trigger rejects UPDATE/DELETE attempts.

This is a default-deny boundary, not a substitute for application authorization.
Never expose the service-role credential to a browser or client bundle. The
migration assumes the standard Supabase roles (`anon`, `authenticated`,
`service_role`) and the AI rate-limit identity sequence created by migration
`202612230002`.

## Migration

Review the SQL migrations, then apply them manually to a dedicated database
using your approved deployment process, in numeric order:

```sh
psql "$CMS_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/web/db/migrations/202612230001_qamariya_cms.sql
psql "$CMS_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/web/db/migrations/202612230002_qamariya_ai_rate_limits.sql
psql "$CMS_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/web/db/migrations/202612230003_qamariya_security_hardening.sql
```

These migrations have **not** been run against any database. Do not apply them
to production without owner approval and a verified backup/restore plan.

## Runtime composition

Use `createPostgresCmsHandler({ pool, security })` from a server-only Next.js
route. Supply:

- A real PostgreSQL pool implementing `connect()`, transactional `query()`,
  and `release()`.
- `resolveSession(request)` that verifies the actual session and returns a
  trusted principal.
- `verifyCsrf(request, principal)` for unsafe requests.
- `consumeRateLimit({ request, principal })` backed by a shared limiter.
- Explicit HTTPS `allowedOrigins`.

The factory composes `CmsContentService`, `PostgresCmsRepository`, and the
request-scoped security adapter. It does not create credentials, connect to
Supabase, run migrations, or fall back to local/in-memory storage. No production
API route is mounted until these real adapters and deployment secrets have
been reviewed and supplied.

## Verification boundary

The repository contract tests use a controlled PostgreSQL protocol fake to
verify parameter binding, transaction boundaries, rollback, optimistic locking,
and idempotency behavior. The migration security contract test checks the
default-deny RLS and append-only audit declarations, but does not execute SQL.
Before production enablement, run migrations and integration tests against the
actual PostgreSQL engine and deployment role; fakes and static tests do not
replace that verification.
