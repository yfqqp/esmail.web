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
  publicRateLimit       // separate anonymous-safe public limiter
});
```

The bootstrap composes both PostgreSQL handlers once and registers them with the mounted Next.js routes. It does not open a database connection eagerly. It does not create credentials, configure an identity provider, run migrations, or provide a fake fallback.

## Required deployment-owned adapters

- `pool` must implement the PostgreSQL pool contract used by `PostgresCmsRepository`.
- `resolveSession(request)` must validate a provider-issued session on the server and return a trusted principal with a supported role and assurance level.
- `verifyCsrf(request, principal)` must validate the CSRF token for every unsafe request.
- `consumeRateLimit({ request, principal })` must enforce a shared, bounded per-principal limit.
- `allowedOrigins` must list exact trusted HTTPS origins.
- `publicRateLimit(request)` must be a separate anonymous-safe limiter.

### Identity and assurance trust requirements

The session resolver is a security-critical trust boundary, not a decoder for client-supplied claims. Before returning a principal, it must:

1. Verify the session's cryptographic integrity using the identity provider's supported server-side verification mechanism. Reject unsigned, malformed, expired, not-yet-valid, revoked, or otherwise invalid sessions.
2. Validate issuer and audience (and authorized client/tenant where applicable) against deployment configuration. Do not accept a token merely because it can be decoded.
3. Resolve the subject to the application's canonical user record. Derive CMS roles from trusted server-side authorization data; never accept roles, permissions, user IDs, or an `authenticated` flag from request bodies, query parameters, arbitrary headers, or unverified token claims.
4. Set `assuranceLevel` only from a provider-verified authentication context for this session. AAL2 must represent a completed, currently valid MFA/authenticator assurance event under the provider's documented semantics. Never infer it from a role, a client flag, a query parameter, or a caller-controlled header.
5. Fail closed if session status, user status, role lookup, MFA assurance, revocation state, or any required provider verification is unavailable or ambiguous. Do not silently downgrade an unverifiable privileged session to a trusted principal.

The adapter accepts only `authenticated: true`, a non-empty canonical principal ID, a non-empty list containing exclusively supported roles, and `assuranceLevel` equal to `aal1` or `aal2`. These shape checks are defense in depth; they do not prove that the resolver obtained the values from a trustworthy source. The deployment integration must supply that proof.

Do not expose provider tokens or session secrets to browser code, logs, audit payloads, or CMS responses. Keep provider verification keys/secrets in deployment-managed secret storage and define key rotation and session revocation behavior before activation.

## Request authorization behavior

The admin handler requires a request-scoped verified principal, exact trusted-origin checks for mutations, JSON content type, successful CSRF verification, a passing per-principal rate limit, role capability authorization, and AAL2 for privileged capabilities. The public handler is GET-only, applies its separate anonymous-safe rate limit, and serializes published fields only.

AAL2-gated capabilities currently include content publishing, content archiving, audit access, AI management, and media management. The CMS permission matrix is an additional authorization check; it cannot compensate for a weak session resolver.

## Current activation boundary

- Route modules, PostgreSQL repository, migration files, security adapters and bootstrap composition are implemented and covered by automated contract tests.
- The request-security adapter scopes an immutable principal to one request with `AsyncLocalStorage`, rejects malformed principals, and fails closed when session, CSRF, or rate-limit adapters deny or throw.
- No identity provider, production pool, or deployment secret is configured by this repository.
- No migration has been applied to any database, and CI does not contact a production database.
- Public pages read through `/api/content`; while runtime is unavailable the UI must retain its localized unavailable state rather than display preview fixtures.
- Production activation still requires owner-approved identity/session integration, a dedicated non-production database, reviewed migrations, backup/restore verification and deployment-environment integration tests.

Do not activate the runtime until the identity provider, server-side role mapping, MFA assurance semantics, CSRF strategy, revocation behavior, rate limiting, secret management, and non-production integration tests have been reviewed and approved.
