# CMS content quality audit

The evaluator is a read-only preflight over documents currently loaded by the active workbench.

- Required title, summary and body across Arabic, English and Russian.
- Optional SEO fields, with recommended maximum lengths of 60 characters for SEO titles and 160 for descriptions.
- Content title, summary and body length guidance; cover-image alternative text; and tags.
- Duplicate localized titles and normalized slugs within the same content type. Archived records are excluded from collision analysis.

Slug collisions are warnings, not automatic publication blockers. The audit never rewrites content. It sees only the loaded workspace and is not a global server-side uniqueness guarantee. JSON exports include duplicate title and slug groups.
