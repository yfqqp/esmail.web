# QAMARIYA CMS runtime wiring

The Next.js handlers at `/api/cms` (editorial/admin) and `/api/content` (published, read-only content) are mounted. Both fail closed with `503 CMS_RUNTIME_UNAVAILABLE` until trusted server adapters are installed. They never create a database pool, read credentials, run migrations, or use local/in-memory content as a production fallback.

## Canonical server bootstrap

Use `configurePostgresCmsRuntime` from `apps/web/lib/cms/cms-postgres-runtime-bootstrap.ts` exactly once during server bootstrap, from a server-only module:

```ts
configurePostgresCmsRuntime({
  pool,                 // deployment-owned PostgreSQL pool
  security: {
    resolveSession,     // verifies the real application session
    verifyCsrf,         // verifies unsafe-request CSRF tokens
    consumeRateLimit,   // authenticated per-principal limiter
    allowedOrigins: ["https://your-approved-cms-origin.example"]
  },
  publicRateLimit      // separate anonymous-safe public limiter
});
```

The bootstrap composes both PostgreSQL handlers once and registers them with the mounted Next.js routes. It does not open a database connection eagerly. It does not create credentials, configure an identity provider, run migrations, or provide a fake fallback.

## Required deployment-owned adapters

- `pool` must implement the PostgreSQL pool contract used by `PostgresCmsRepository`.
- `resolveSession(request)` must verify the actual session and return a trusted principal with a supported role and assurance level.
- `verifyCsrf(request, principal)` must validate the CSRF token for every unsafe request.
- `consumeRateLimit({ request, principal })` must enforce a shared, bounded per-principal limit.
- `allowedOrigins` must list exact trusted HTTPS origins.
- `publicRateLimit(request)` must be a separate anonymous-safe limiter.

The public handler is GET-only and serializes published fields only. The admin handler enforces request-scoped session, CSRF, origin, rate-limit, role and AAL2 checks.

## Current activation boundary

- Route modules, PostgreSQL repository, migration files, security adapters and bootstrap composition are implemented and covered by automated contract tests.
- No identity provider, production pool, or deployment secret is configured by this repository.
- No migration has been applied to any database, and CI does not contact a production database.
- Public pages read through `/api/content`; while runtime is unavailable the UI must retain its localized unavailable state rather than display preview fixtures.
- Production activation still requires owner-approved identity/session integration, a dedicated non-production database, reviewed migrations, backup/restore verification and deployment-environment integration tests.
