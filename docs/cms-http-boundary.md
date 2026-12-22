# CMS HTTP boundary contract

This module provides a framework-neutral HTTP boundary for the CMS application service. It is intentionally not mounted as a production route until the project supplies its real session/CSRF verifier, per-principal rate limiter, and durable repository adapter.

## Required adapters

- `verifyRequest(request)` must verify the authenticated session and enforce same-origin plus CSRF policy. It must return exactly `true`; missing or false verification fails closed.
- `rateLimit(request)` must enforce a bounded per-principal limit and return exactly `true` when allowed.
- `service` is the existing `CmsContentService`, which performs capability and AAL2 checks.

## HTTP contract

- `GET`: list content with optional `type`, `status`, `locale`, `search`, `limit`, and `cursor` filters.
- `GET ?mode=versions&id=...`: list version history.
- `GET ?mode=audit&id=...`: read the audit trail (service enforces AAL2).
- `POST`: create a draft from `{ "document": ... }`.
- `POST ?mode=import`: bulk-create drafts from `{ "documents": [...] }`.
- `PATCH`: save a draft from `{ "id": "...", "patch": {...}, "expectedVersion": n }`.

Every response is JSON and marked `no-store`. Request bodies are limited to 2 MB, query keys and values are allowlisted, request IDs are validated, and service errors are mapped to stable HTTP status codes. Unknown internal errors are intentionally redacted.

## Deliberate integration boundary

No Next.js route is mounted by this change. Do not pass a mock or in-memory authorizer/repository to production. Before mounting, wire the real authentication, origin/CSRF, rate-limit and durable transaction adapters, then add deployment-environment integration tests. No Supabase project or production data is changed by this contract.
