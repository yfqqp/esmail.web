# Visual editor workbench

The client-side workbench provides a local, non-persistent editing sandbox around the validated page-document engine.

## Included
- Component tree with selection and nested hierarchy.
- Add, remove and select common page components.
- Localized content editing for Arabic, English and Russian.
- Structural and content blocks: section, container, grid, stack, heading, paragraph, image, button, spacer and divider.
- Basic component properties (heading level, button destination, image source/alt text, alignment, responsive text color/background and padding).
- Base, tablet and mobile preview modes.
- Undo/redo using the bounded editor history, including Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z outside form fields.
- Live preview through the shared `VisualPageRenderer`, with click-to-select component targeting from the rendered page.\n- Complete component-specific controls for section/container sizing, grid columns, stack spacing, image fit/ratio, button variants and spacer size.\n- Expanded responsive style controls for text/background colors, font size, maximum width, radius, padding, margin, gap and text alignment at each breakpoint.\n- A safer root-level insertion fallback when the selected component cannot contain children.

## Safety and deliberate limitations
- The workbench does not expose a publish action and does not claim changes are saved remotely.
- It uses a local session actor only; it is not an authentication boundary.
- No database adapter, Supabase activation, storage writes, content import or deployment is performed.
- Before production use, mount it behind authenticated server routes, enforce permissions and AAL2 for privileged actions, add concurrency-safe persistence and transactional audit logging, and add server-side draft recovery.


## Cross-tab draft conflict resolution

The browser-level conflict test now exercises both directions without reloading away the second tab's state: when one tab explicitly keeps its local version, the other tab must detect the external write and resolve it through the visible conflict controls; a subsequent edit in that tab must then be detected by the first tab. This verifies the actual storage-event flow and both explicit resolution paths rather than relying on a page reload to mask stale-tab state.
