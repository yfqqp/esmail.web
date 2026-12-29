# Visual editor page revision history

The visual editor stores a bounded, browser-local revision timeline per page. A snapshot is recorded after a successful local autosave or explicit Save draft action when the document differs from the newest snapshot. Before restoring an older snapshot, the current document is offered to the timeline so active work remains recoverable.

- Up to 12 revisions per page and 4 MiB serialized history per page; oldest entries are discarded first.
- Documents are revalidated against the editor schema and page slug; consecutive identical snapshots are deduplicated.
- Restores return a cloned document. Deleting a page clears its timeline but does not affect other pages.
- Workspace backups include each page's revision timeline and restore it transactionally with page drafts. Backups created before revision-history support remain importable; their missing timelines are restored as empty. This is local recovery history, not a server audit log. Browser storage clearing removes it.
