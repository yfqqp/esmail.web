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


## Editorial triage queue

The local preview builds a cross-document quality queue. Archived records are excluded; all other records with blockers or warnings are ordered by blocker count, warning count, lowest average locale completion, newest update, then stable document ID. The list displays the active interface locale's title, workflow status, blocker/warning counts and average completion. Its action opens the selected record in the local editor. This is a review aid only: it does not change workflow status or authorize publication.


## Editorial quality dashboard

The editorial triage queue includes aggregate counters for all items needing attention, items with blockers, warning-only items and average completion. It reports incomplete document counts per locale (AR/EN/RU), supports a text search over title, slug and ID, and offers All / Blockers / Warnings-only filters. The summary is derived from the full queue; filters affect only the visible rows. The dashboard remains read-only and local to the preview workspace.


The editorial queue can also be exported as a UTF-8 CSV file for spreadsheet review. The serializer quotes every field, escapes embedded quotes, and neutralizes formula-leading text values to reduce spreadsheet formula-injection risk. The export includes all queued records, not only the currently filtered rows.


## Editorial queue progressive disclosure

The preview dashboard initially renders up to 12 priority items to keep the workspace compact. When more items match the current search and filter, a localized **Show more** control reveals the next batch of up to 12. Changing the query or filter resets the visible batch. CSV export remains independent of the visible subset and includes the complete queue. This remains a local preview feature and does not change server persistence or publication behavior.


## Complete editorial audit export

The quality model can also build a complete, immutable audit snapshot across the currently supplied documents. It excludes archived records, computes readiness rate and average completion, groups documents by workflow status and content type, counts missing locales, and ranks the most frequent findings. Exact duplicate titles are detected within the same content type and locale after Unicode NFKC normalization, whitespace folding and locale-aware case folding; both affected documents receive a warning, not a publication blocker. This check is intentionally scoped to the loaded dataset and must not be interpreted as a global uniqueness constraint.

The versioned JSON serializer exports the complete audit snapshot (including per-document findings and duplicate-title groups) for offline review. The report is deterministic for the same input, does not mutate documents, and performs no network or persistence operations. It remains advisory; the server-side CMS service and database constraints remain authoritative.
