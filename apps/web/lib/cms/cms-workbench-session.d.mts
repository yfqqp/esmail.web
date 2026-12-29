import type { CmsContentDocument } from "./content-schema";

export interface CmsWorkbenchDetail {
  document: CmsContentDocument;
  versions: readonly unknown[];
  audit: readonly unknown[];
}
export interface CmsWorkbenchSessionSnapshot {
  status: "idle" | "loading" | "ready" | "error";
  items: readonly CmsContentDocument[];
  selectedId: string | null;
  detail: CmsWorkbenchDetail | null;
  error: unknown;
  busyAction: string | null;
  filters: Record<string, unknown>;
}
export interface CmsWorkbenchDataSource {
  listAll(filters?: Record<string, unknown>): Promise<{ items: unknown[]; total: number; loaded: number }>;
  loadDetail(id: string): Promise<CmsWorkbenchDetail>;
  createDraft(document: unknown, options?: unknown): Promise<unknown>;
  importDrafts(documents: unknown[], options?: unknown): Promise<unknown>;
  reorder(type: "project" | "article", ids: string[], options?: unknown): Promise<{ type: "project" | "article"; ids: readonly string[] }>;
  saveDraft(document: unknown, patch: unknown, options?: unknown): Promise<unknown>;
  submitForReview(document: unknown, options?: unknown): Promise<unknown>;
  withdrawFromReview(document: unknown, options?: unknown): Promise<unknown>;
  publish(document: unknown, options?: unknown): Promise<unknown>;
  archive(document: unknown, options?: unknown): Promise<unknown>;
  restoreArchived(document: unknown, options?: unknown): Promise<unknown>;
  restoreVersion(document: unknown, sourceVersion: number, options?: unknown): Promise<unknown>;
}
export declare class CmsWorkbenchSession {
  constructor(options: { dataSource: CmsWorkbenchDataSource });
  getSnapshot: () => CmsWorkbenchSessionSnapshot;
  subscribe: (listener: () => void) => () => boolean;
  listAll(filters?: Record<string, unknown>): Promise<{ items: readonly CmsContentDocument[]; total: number; loaded: number }>;
  load(filters?: Record<string, unknown>): Promise<CmsWorkbenchSessionSnapshot>;
  select(id: string): Promise<CmsWorkbenchSessionSnapshot>;
  fetchLatestDetail(id: string): Promise<CmsWorkbenchDetail>;
  createDraft(document: unknown, options?: unknown): Promise<unknown>;
  importDrafts(documents: unknown[], options?: unknown): Promise<unknown>;
  reorder(type: "project" | "article", ids: string[], options?: unknown): Promise<{ type: "project" | "article"; ids: readonly string[] }>;
  saveDraft(patch: unknown, options?: unknown): Promise<unknown>;
  submitForReview(options?: unknown): Promise<unknown>;
  withdrawFromReview(options?: unknown): Promise<unknown>;
  publish(options?: unknown): Promise<unknown>;
  archive(options?: unknown): Promise<unknown>;
  restoreArchived(options?: unknown): Promise<unknown>;
  restoreVersion(sourceVersion: number, options?: unknown): Promise<unknown>;
}
