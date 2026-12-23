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
