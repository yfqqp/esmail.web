CMS content import preflight

The preview accepts a raw JSON array or a versioned { schemaVersion: 1, documents: [...] } envelope. It is intentionally separate from the local workspace backup format. Files are limited to 2 MB and 50 records. Each record is schema-validated, converted to a draft, and stripped of publication and server-maintained version metadata. Existing and within-file ID/type+slug collisions are reported per row; one invalid record does not hide other valid records.

Applying a preview imports only selected, valid rows and repeats duplicate checks against the latest document set to prevent stale-preview collisions. This is a local preview workflow only: it does not persist to a server, authorize a user, or publish imported content. Production bulk import remains behind the authenticated CMS service and a durable transactional repository.
