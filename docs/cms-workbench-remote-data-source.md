# CMS workbench remote data source

The remote data source is the persistence-facing adapter for the editorial workbench. It wraps the typed same-origin `CmsApiClient` and provides bounded operations for listing, detail/history loading, bulk import, and the complete editorial lifecycle.

## Guarantees

- Remote listing follows every cursor and stops on repeated cursors rather than looping forever.
- The default maximum is 500 documents and each page is capped at 100.
- Filter names and values are allowlisted before a request is made.
- Detail, version history, and audit history load concurrently.
- Every lifecycle mutation uses the document's current optimistic version; callers cannot accidentally submit a stale version argument.
- Bulk import is limited to 1–50 documents, matching the CMS service transaction boundary.
- Malformed API pages/documents fail closed. No localStorage or in-memory fallback is hidden inside this adapter.

## Integration boundary

Construct the data source only after the application has an authenticated `CmsApiClient` with a real same-origin route and CSRF-token provider. The current editorial workbench remains explicitly local/demo mode until that route, session, request verification, rate limiting, and PostgreSQL pool are composed. Do not silently switch a user's local workspace to remote mode or claim that this adapter itself creates a production endpoint.

## Tests

Run `npm run test:cms-workbench-remote --workspace @qamariya/web`.
