# Visual editor server persistence

A dedicated fail-closed API is mounted at /api/editor. GET lists or reads a page; POST creates a validated draft; PUT updates with an expectedVersion check. Mutations require a trusted owner/admin/editor principal at AAL2, request verification, and rate limiting. Actor identity comes only from the request-scoped principal.

The PostgreSQL repository writes the page, immutable version snapshot, append-only audit event, and idempotency result in one transaction. Migration 202612230004 enables RLS, revokes browser roles, grants only service_role, and prevents audit mutation.

The route returns 503 until a trusted runtime resolver is installed. No pool, session, CSRF, rate-limit adapter, or secret is created here. CI does not execute migrations. The current workbench still uses local recovery drafts; authenticated UI bootstrap and runtime installation remain separate follow-up work.

The editor request-security adapter now provides an explicit host integration contract: trusted HTTPS origins, request-scoped immutable principals, exact JSON mutation checks, CSRF verification, and fail-closed rate limiting. The adapter does not resolve cookies, issue CSRF tokens, or connect to a rate-limit store itself; the deployment must supply those trusted functions. Its automated tests run in CI without external services.
