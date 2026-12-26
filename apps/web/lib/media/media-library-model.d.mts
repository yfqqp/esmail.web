export interface MediaDraft {
  id: string; name: string; mimeType: string; sizeBytes: number; lastModified: number;
  title: string; altText: string; folder: string; tags: string[]; valid: boolean; reason: "invalid_request" | "unsupported_type" | "invalid_size" | null;
  previewUrl: string | null; dimensions: { width: number; height: number } | null; previewFailed: boolean;
}
export const MEDIA_LIBRARY_MAX_ITEMS: 24;
export function createMediaDraft(file: { name: string; type: string; size: number; lastModified: number }, id: string, previewUrl?: string | null): MediaDraft;
export function updateMediaDraft(items: MediaDraft[], id: string, patch: Partial<Pick<MediaDraft, "title" | "altText" | "dimensions" | "previewFailed" | "folder" | "tags">>): MediaDraft[];
export function removeMediaDraft(items: MediaDraft[], id: string): MediaDraft[];
export function filterMediaDrafts(items: MediaDraft[], options?: { query?: string; filter?: "all" | "valid" | "invalid" | "missing-alt"; sort?: "newest" | "oldest" | "name" | "largest" }): MediaDraft[];
export function getMediaLibrarySummary(items: MediaDraft[]): { count: number; validCount: number; invalidCount: number; missingAltCount: number; altTextCoverage: number; totalBytes: number; maxItems: number; maxBytesPerFile: number };

export function createMediaMetadataManifest(items: MediaDraft[], exportedAt?: string): {
  schemaVersion: 1; exportedAt: string; count: number;
  assets: Array<Pick<MediaDraft, "id" | "name" | "title" | "altText" | "mimeType" | "sizeBytes" | "lastModified" | "valid" | "reason" | "dimensions" | "folder" | "tags"> & { fileName: string; needsAltText: boolean }>;
};

export function mergeMediaTags(existing: string[], additions: string[]): readonly string[];
