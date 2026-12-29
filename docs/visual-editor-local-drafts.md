# Visual editor local draft persistence

The visual editor now keeps a recoverable draft in the current browser profile using `localStorage`.

## Behavior
- Draft key is scoped to the page slug and envelope schema version.
- Changes are autosaved after a short debounce; the toolbar also offers an immediate save action.
- On opening the editor, the most recent valid draft is restored and the selected component is reset to the first available node.
- The envelope stores a schema version, ISO timestamp and validated page document.
- Restored content passes the same page-document parser and allowlist validation as imported JSON.
- Payloads are limited to 1 MB. Storage quota and malformed-draft errors are surfaced in the editor rather than silently discarded.
- Export/import JSON remains available as a portable backup.

## Boundaries
This is browser-local persistence only. It does not create a server-side draft, authenticate an editor, write to Supabase, publish a page, or synchronize drafts across devices/browsers. Clearing browser site data removes the local draft; use JSON export for an independent backup.
