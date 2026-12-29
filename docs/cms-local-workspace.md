# CMS offline workspace and portable backups

The CMS preview workbench supports a recoverable, browser-local workspace and portable JSON backups.

## Stored workspace
- CMS documents, current selection, recent activity and up to ten local snapshots per document.
- Autosaves in the current browser profile after changes settle.
- Restores the last valid workspace on opening the preview.
- Rejects unknown schema versions, malformed JSON, invalid content records, duplicate IDs/slugs, invalid history references and oversized payloads.
- Maximum 500 documents, 50 activity entries, 10 snapshots per document and 5 MB serialized workspace.
- Import validates the complete backup before replacing the current in-memory workspace.
- Export includes the complete workspace envelope and schema version.
- Reset restores the sample dataset and persists that reset as the new local workspace.

## Boundaries
This is a local preview workflow, not a production CMS persistence adapter. It does not write to Supabase, authenticate users, synchronize across devices, or publish content. Browser storage may be cleared by the user or browser; export backups should be kept separately.
