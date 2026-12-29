# QAMARIYA AI rate limiting

The AI generation service accepts a required `rateLimiter.consume({ actorId, task })` dependency. This module supplies a policy-enforcing adapter around a store contract:

- Limits are independent for each authenticated actor and task.
- The policy is validated at construction; task IDs and actor IDs are validated at every call.
- The store operation receives the configured limit, sliding-window duration and a server timestamp.
- Store failures, malformed decisions and capacity exhaustion fail closed. No provider request should proceed when rate-limit state cannot be checked.
- A denied decision raises `AI_RATE_LIMITED` with a bounded retry delay; the AI HTTP boundary maps it to HTTP 429 and a `Retry-After` header.

## Production requirement

A production store **must** implement `consume` atomically across all application instances. Use a transactional database operation or a shared Redis script/transaction. Do not implement this contract with process-local memory in a horizontally scaled deployment.

`createInMemoryAiRateLimitStore` exists only for deterministic tests and single-process local development. It has a bounded key count, prunes expired buckets, and fails closed at capacity. It is not a production persistence adapter and does not provide cross-instance protection.

No database, Redis, Supabase project, secret, route, or provider connection is created by this module. The runtime composition must explicitly inject the production shared store before AI generation is exposed.

## PostgreSQL implementation

`createPostgresAiRateLimitStore(pool)` implements the shared-store contract with PostgreSQL transactions and transaction-scoped advisory locks. Decisions for the same authenticated actor and task are serialized across application instances. The store deletes expired events for the active bucket, counts the remaining sliding-window events, then inserts only when capacity remains.

Apply `apps/web/db/migrations/202612230002_qamariya_ai_rate_limits.sql` through the separately approved database migration process before wiring this adapter into a production runtime. This repository change does not connect to a database or execute migrations.

The table stores actor identifiers, task identifiers, and timestamps only; it never stores prompts or generated content. Keep actor IDs server-derived from the authenticated principal. Never accept actor IDs from request bodies.

Inactive actors' expired rows are removed by bounded `pruneExpired({ before, batchSize })` maintenance calls. Schedule these from a trusted maintenance process with a retention cutoff at least as old as the maximum active rate-limit window. Each call deletes no more than 5,000 rows. Monitor table and index growth.

No runtime pool, credentials, migration runner, scheduled job, or production route is created by this module. Production composition must inject a managed PostgreSQL pool and schedule bounded cleanup. Storage failures are sanitized and fail closed.


## PostgreSQL runtime composition

`createPostgresAiRuntime` composes the PostgreSQL store, policy-enforcing limiter, environment task policy, generation service and HTTP boundary. It requires the caller to inject a managed pool, provider adapters, durable audit writer, request verifier and trusted authorizer. Composition performs no connection, migration, route registration or external request.

The HTTP boundary passes the verified `Request` to `authorizer.resolvePrincipal({ request })`. The authorizer must resolve the session from trusted server-side authentication state and return the principal's immutable ID, roles and AAL2 assurance. The generation service derives the rate-limit actor exclusively from that principal. Unknown body fields such as `actorId` are rejected.

Rate-limit storage outages return a sanitized HTTP 503 and stop provider execution. A full window returns HTTP 429 with `Retry-After`. The composition is deliberately not mounted as a Next.js production route: the host application must first supply and review its real authentication, pool, provider, audit and CSRF adapters. The PostgreSQL migration remains a separately approved operation.
