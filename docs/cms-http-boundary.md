# CMS HTTP boundary contract

This module provides a framework-neutral HTTP boundary for the CMS application service. It is intentionally not mounted as a production route until the project supplies its real session/CSRF verifier, per-principal rate limiter, and durable repository adapter.

## Required adapters

- `withPrincipal(request, callback)` is mandatory and must establish an isolated request-scoped principal context before invoking the callback. Use `createCmsRequestSecurity` for this wrapper.
- `verifyRequest()` must return exactly `true` only inside a verified request scope.
- `rateLimit(request)` must enforce a bounded per-principal limit and return exactly `true` when allowed.
- `authorizer.resolvePrincipal()` from the same security adapter must be supplied to `CmsContentService`, ensuring the service sees the principal verified for that exact request.
- `service` is the existing `CmsContentService`, which performs capability and AAL2 checks.

## Session resolver security contract

The injected session resolver is trusted server infrastructure. It must cryptographically verify the provider-issued session, validate issuer/audience and time bounds, check revocation/session status, resolve the canonical application user, and map roles from trusted server-side authorization data. It must not trust identity, roles, permissions, or authentication state from caller-controlled request fields or unverified token claims.

The resolver must derive `assuranceLevel` from provider-verified authentication context. In particular, `aal2` must mean that the provider confirms the required MFA assurance for the current valid session; it must never be supplied by the browser or inferred from role membership. The principal shape checks in this module are defense in depth only and do not authenticate the resolver's output. See [CMS runtime wiring](./cms-runtime-wiring.md#identity-and-assurance-trust-requirements) for the deployment acceptance requirements.

If verification, revocation lookup, canonical user lookup, role mapping, or assurance evaluation fails or returns ambiguous data, the resolver must return no principal. Do not activate production routes with a mock resolver or an unverified JWT decoder.

## HTTP contract

- `GET`: list content with optional `type`, `status`, `locale`, `search`, `limit`, and `cursor` filters.
- `GET ?mode=versions&id=...`: list version history.
- `GET ?mode=audit&id=...`: read the audit trail (service enforces AAL2).
- `POST`: create a draft from `{ "document": ... }`.
- `POST ?mode=import`: bulk-create drafts from `{ "documents": [...] }`.
- `PATCH`: save a draft from `{ "id": "...", "patch": {...}, "expectedVersion": n }`.

`createCmsRequestSecurity` requires an injected session resolver, CSRF verifier, per-principal rate limiter, and explicit trusted origins. Unsafe requests require an exact trusted `Origin`, JSON content type, and successful CSRF verification; cross-site Fetch Metadata is rejected. The adapter scopes the immutable principal with `AsyncLocalStorage` and clears it after each request, including concurrent requests.

Every response is JSON and marked `no-store`. Request bodies are limited to 2 MB, query keys and values are allowlisted, request IDs are validated, and service errors are mapped to stable HTTP status codes. Unknown internal errors are intentionally redacted.

## Deliberate integration boundary

No production identity provider or durable database is enabled by this contract. Do not pass a mock or in-memory authorizer/repository to production. Before mounting, wire `createCmsRequestSecurity` to the real session, CSRF and rate-limit adapters, plus the durable transaction repository, then add deployment-environment integration tests. No Supabase project or production data is changed by this contract.

## Complete editorial HTTP action surface

The HTTP handler exposes the service's complete editorial lifecycle without bypassing the domain service:

- `GET ?mode=document&id=...` reads one document with content:read.
- `GET ?mode=versions&id=...` and `GET ?mode=audit&id=...` return bounded immutable history and audit records.
- `POST ?mode=submit-review`, `withdraw-review`, `publish`, `archive`, and `restore-archived` each accept only `{ id, expectedVersion }`.
- `POST ?mode=restore-version` accepts only `{ id, sourceVersion, expectedVersion }`. A historical snapshot is restored as a new draft version; history is never rewound.
- Draft create, bulk import and draft patch retain their strict field allowlists.

Every mutation receives the validated request ID generated or supplied by the HTTP boundary. The service remains responsible for capability checks, AAL2 requirements, lifecycle preconditions, content validation and optimistic-version checks. The repository must still enforce compare-and-swap, audit coupling and idempotency transactionally.

The handler requires the full service method surface at construction time, so a partially wired adapter fails immediately instead of silently exposing an incomplete admin API. This remains a framework-neutral handler: no production Next.js route, authentication provider or durable database is enabled by this contract.
