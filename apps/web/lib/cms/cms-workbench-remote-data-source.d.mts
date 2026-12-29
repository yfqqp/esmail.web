import type { CmsContentDocument } from "./content-schema";
import type { CmsApiClient, CmsApiListFilters, CmsApiRequestOptions } from "./cms-api-client.mjs";

export interface CmsWorkbenchRemoteDataSourceOptions {
  client: CmsApiClient;
  maxDocuments?: number;
  pageSize?: number;
}
export interface CmsWorkbenchRemoteListResult<T = unknown> {
  items: T[];
  total: number;
  loaded: number;
}
export interface CmsWorkbenchRemoteDetail<TDocument = Record<string, unknown> & { id: string; version: number }, TVersions = readonly unknown[], TAudit = readonly unknown[]> {
  document: TDocument;
  versions: TVersions;
  audit: TAudit;
}
export declare class CmsWorkbenchRemoteDataSource {
  constructor(options: CmsWorkbenchRemoteDataSourceOptions);
  listAll(filters?: CmsApiListFilters): Promise<CmsWorkbenchRemoteListResult<CmsContentDocument>>;
  loadDetail(id: string, options?: { historyLimit?: number; auditLimit?: number; signal?: AbortSignal }): Promise<CmsWorkbenchRemoteDetail<CmsContentDocument>>;
  createDraft(document: unknown, options?: CmsApiRequestOptions): Promise<unknown>;
  importDrafts(documents: unknown[], options?: CmsApiRequestOptions): Promise<{ imported: number }>;
  reorder(type: "project" | "article", ids: string[], options?: CmsApiRequestOptions): Promise<{ type: "project" | "article"; ids: readonly string[] }>;
  saveDraft(document: { id: string; version: number }, patch: unknown, options?: CmsApiRequestOptions): Promise<unknown>;
  submitForReview(document: { id: string; version: number }, options?: CmsApiRequestOptions): Promise<unknown>;
  withdrawFromReview(document: { id: string; version: number }, options?: CmsApiRequestOptions): Promise<unknown>;
  publish(document: { id: string; version: number }, options?: CmsApiRequestOptions): Promise<unknown>;
  archive(document: { id: string; version: number }, options?: CmsApiRequestOptions): Promise<unknown>;
  restoreArchived(document: { id: string; version: number }, options?: CmsApiRequestOptions): Promise<unknown>;
  restoreVersion(document: { id: string; version: number }, sourceVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
}
