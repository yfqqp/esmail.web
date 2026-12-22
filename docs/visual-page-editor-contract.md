# QAMARIYA Visual Page Editor contract

The visual editor is a persistence-neutral page composition engine. It defines a constrained component tree rather than storing arbitrary JSX, HTML, CSS, or executable scripts.

## Supported component blocks

- Layout: section, container, grid, stack, spacer, divider.
- Content: heading, paragraph, image, button.
- Every node has a stable ID and a component-specific property allowlist.
- Text content is plain text stored separately for Arabic, English and Russian.
- Responsive styles are represented at base, tablet and mobile breakpoints.

## Validation and safety

- A page requires a stable ID, valid slug, status, positive version and at least one root block.
- Node IDs are unique; nesting is capped at 12 levels and pages at 250 blocks.
- Unknown component properties are rejected.
- Images require safe HTTP(S) or same-origin paths and non-empty alternative text.
- Buttons require safe HTTP(S), same-origin or mailto destinations and accessible labels.
- Style properties and values are allowlisted; arbitrary CSS, event handlers, HTML and script URLs are not accepted.
- The editor stores plain text only. Rich text must be introduced later with a separately reviewed safe document format and renderer.

## Editing operations

The immutable operation engine supports adding, removing, moving, updating component properties, editing localized copy and setting responsive styles. Every accepted operation revalidates the full page tree and increments the document version. Invalid operations fail without mutating the source document.

The history layer supports bounded undo/redo (default consumer limit: 50 steps). Undo and redo create new monotonically increasing versions instead of rewinding the version counter, so optimistic concurrency remains viable.

## Portable page documents

The engine provides validated JSON interchange:
- Export serializes only a page document that passes the complete tree validator.
- Import accepts JSON up to 1 MB, parses it as data (never executable code), validates every node and property, and returns an independent clone.
- Invalid JSON, unsupported nodes, unsafe URLs, duplicate IDs, invalid styles, and oversized payloads are rejected before the editor state changes.
- The workbench exposes localized import/export controls. Imported documents replace the current in-memory preview and start a fresh undo/redo history.

This is a portable local file workflow, not server persistence or publication. Imported content remains a draft unless its validated status is explicitly part of the accepted document; no import action publishes content.

## Integration boundary

This module does not authenticate users or persist content. A future server-side editor service must:
1. Resolve the authenticated actor and role.
2. enforce the expected document version atomically in the persistence adapter.
3. call the pure operation engine with server-derived actor identity.
4. persist the new document and an audit event transactionally.
5. expose only allowlisted media URLs and render the validated component tree.

No Supabase connection, migrations, production writes, or public editing routes are part of this phase.

## Verification

Run `npm run test:editor --workspace @qamariya/web`. Tests cover valid localized trees, immutable edits, nested add/move/remove, duplicate IDs, unsafe URLs and styles, responsive styling, empty-page prevention, undo/redo, and history bounds.
