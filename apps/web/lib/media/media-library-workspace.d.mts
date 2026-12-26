import type { MediaDraft } from "./media-library-model.mjs";
export const MEDIA_WORKSPACE_STORAGE_KEY: "qamariya.media-library.workspace.v1";
export const MEDIA_WORKSPACE_MAX_BYTES: 131072;
export function createMediaWorkspaceSnapshot(items: MediaDraft[], savedAt?: string): {
  schemaVersion: 1; savedAt: string; count: number;
  assets: Array<{ id: string; name: string; mimeType: string; sizeBytes: number; lastModified: number; title: string; altText: string; folder: string; tags: string[]; dimensions: { width: number; height: number } | null }>;
};
export function restoreMediaWorkspaceSnapshot(snapshot: unknown): MediaDraft[];
export function parseMediaWorkspaceBackup(text: string): MediaDraft[];

export function mergeMediaWorkspaceBackup(currentItems: MediaDraft[], backupText: string): {
  items: MediaDraft[]; importedCount: number; skippedDuplicates: number;
};
