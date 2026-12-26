CMS in-memory repository contract

This adapter is a local preview and automated-test implementation only. It is not durable, does not authenticate callers, and must never be selected for production. It exercises the CmsRepository contract while the production database adapter is intentionally deferred.

Covered behavior: optimistic version checks; atomic document/version/audit writes including bulk create; request-ID idempotency; unique content IDs and type/slug pairs; immutable defensive snapshots; deterministic filtering and offset cursor pagination; published-slug lookup constrained by status and locale; bounded audit/version reads; and a pre-commit fault hook proving failed writes leave no partial state.

The adapter has process-local state and loses all data when the process exits. It is not wired to public routes, authentication, Supabase, or production configuration. A durable adapter must implement the same contract with database transactions, database-enforced uniqueness, and server-side authorization.
