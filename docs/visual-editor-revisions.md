# Visual editor page revision history

The visual editor stores a bounded, browser-local revision timeline per page. A snapshot is recorded after a successful local autosave when the document differs from the newest snapshot.

- Up to 12 revisions per page and 4 MiB serialized history per page; oldest entries are discarded first.
- Documents are revalidated against the editor schema and page slug; consecutive identical snapshots are deduplicated.
- Restores return a cloned document. Deleting a page clears its timeline but does not affect other pages.
- This is local recovery history, not a server audit log or a substitute for a workspace backup. Browser storage clearing removes it.
