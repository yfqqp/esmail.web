# PostgreSQL CMS repository and runtime

The CMS now has a PostgreSQL repository implementation in
`apps/web/lib/cms/postgres-repository.mjs`, a migration at
`apps/web/db/migrations/202612230001_qamariya_cms.sql`, and a composition
factory in `apps/web/lib/cms/postgres-runtime.ts`.

## Transaction guarantees

- Document creation, initial version, audit event and idempotency result commit together.
- Bulk imports of up to 50 records run in one transaction; one failed insert rolls back the batch.
- Updates lock the content row, compare the expected version, then write the document, immutable version snapshot, audit event and idempotency result in one transaction.
- Idempotency is keyed by actor, operation and request ID. The row is locked before checking the payload fingerprint; a replay returns the prior result and a changed payload is rejected.
- Unique type/slug and content ID violations are normalized to validation responses.
- All SQL values are parameterized. Search and pagination filters are bounded.

## Migration

Review the SQL migration, then apply it manually to a dedicated database using your approved deployment process, for example:

```sh
psql "$CMS_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/web/db/migrations/202612230001_qamariya_cms.sql
```

The migration has **not** been run against any database. Do not apply it to production without owner approval and a verified backup/restore plan.

## Runtime composition

Use `createPostgresCmsHandler({ pool, security })` from a server-only Next.js route. Supply:

- A real PostgreSQL pool implementing `connect()`, transactional `query()`, and `release()`.
- `resolveSession(request)` that verifies the actual session and returns a trusted principal.
- `verifyCsrf(request, principal)` for unsafe requests.
- `consumeRateLimit({ request, principal })` backed by a shared limiter.
- Explicit HTTPS `allowedOrigins`.

The factory composes `CmsContentService`, `PostgresCmsRepository`, and the request-scoped security adapter. It does not create credentials, connect to Supabase, run migrations, or fall back to local/in-memory storage. No production API route is mounted until these real adapters and deployment secrets have been reviewed and supplied.

## Verification boundary

The repository contract tests use a controlled PostgreSQL protocol fake to verify parameter binding, transaction boundaries, rollback, optimistic locking, and idempotency behavior. Before production enablement, run the migration and add an integration test against the actual PostgreSQL engine and deployment role; the fake does not replace that verification.
