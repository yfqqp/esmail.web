# CMS content quality report

The local CMS editorial preview computes a read-only quality report for Arabic, English and Russian.

## Rules

- Missing title, summary or body in any locale is a blocker.
- Missing dedicated SEO title or description is a recommendation, not a blocker.
- Titles longer than 60 characters, summaries shorter than 35 characters, and bodies shorter than 80 characters are editorial warnings.
- A cover image must include descriptive alternative text.
- Missing tags are a recommendation.
- Locale scores measure the completion of the five core and SEO fields; editorial warnings do not reduce field-completion scores. Scores are heuristic signals, not authorization to publish.

The report is deterministic, does not mutate the source document, and does not transmit content. Production publication must continue to rely on server-side schema validation, authenticated actor checks, and the AAL2 policy. The local preview does not publish or persist to a server.

## Verification

Run `npm run test:cms-quality --workspace @qamariya/web` for the model tests. The CMS browser suite also verifies that the quality panel renders all three locale reports.
