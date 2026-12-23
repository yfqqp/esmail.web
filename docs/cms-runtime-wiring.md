# QAMARIYA CMS runtime wiring

The Next.js handlers at /api/cms and /api/content are mounted and fail closed with 503 CMS_RUNTIME_UNAVAILABLE until trusted server adapters are installed. They never create a database pool, read credentials, run migrations, or use local/in-memory content as a production fallback.

## Server bootstrap contract

A deployment bootstrap may install request-scoped resolvers once:

- getAdminHandler(request) must resolve a handler built with createPostgresCmsHandler({ pool, security }).
- getPublicHandler(request) must resolve a handler built with createPostgresCmsPublicHandler({ pool, publicRateLimit }).
- security must provide trusted session resolution, CSRF verification, authenticated rate limiting, and exact allowed origins.
- publicRateLimit must be a separate anonymous-safe limiter. The authenticated CMS limiter intentionally rejects requests without an authenticated principal.
- The pool must be created by the deployment's approved secret/configuration layer. This repository does not create or own production credentials.

Example wiring, to be performed only after owner approval of infrastructure activation:

    configureCmsRuntimeResolvers({
      getAdminHandler: () => createPostgresCmsHandler({ pool, security }),
      getPublicHandler: () => createPostgresCmsPublicHandler({ pool, publicRateLimit })
    });

The public handler is GET-only and serializes published fields only. The admin handler retains request-scoped session, CSRF, origin, rate-limit, role and AAL2 checks.

## Current state

- Route modules and runtime composition are present.
- Runtime resolvers are not installed by this repository.
- No production database is contacted and no migration is applied.
- Public articles, pages and achievements read only through /api/content; while the runtime is unavailable the UI shows a localized unavailable state.
- Per-document metadata stays noindex until the published runtime can supply verified SEO metadata server-side.
