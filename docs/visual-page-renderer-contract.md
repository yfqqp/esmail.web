# Visual page renderer contract

The visual page renderer is the presentation boundary for validated page documents.

- It validates every document again at render time; invalid documents fail closed.
- It supports all ten editor node types and localized content fallback in the order requested locale, English, Arabic, then Russian.
- It maps responsive style allowlists to scoped, generated classes. Only the editor schema's allowlisted CSS keys and validated scalar values are emitted.
- Local images must use same-origin absolute paths without encoded separators or traversal segments. Remote images are restricted to canonical HTTPS Cloudinary image delivery URLs; arbitrary remote hosts, credentials, query strings, fragments, and non-image Cloudinary resources are rejected.
- Images use the framework image component with explicit dimensions and meaningful alt text; external buttons open in a new tab with `noopener noreferrer`.
- Arabic output receives RTL direction; English and Russian receive LTR direction.
- The renderer is intentionally read-only. Persistence, authenticated editor routes, publish authorization, and CMS integration remain separate server-side responsibilities.
