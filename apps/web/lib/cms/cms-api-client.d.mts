export interface CmsApiRequestOptions { requestId?: string }
export interface CmsApiClientOptions {
  fetchImpl?: typeof fetch;
  getCsrfToken: () => string | Promise<string>;
  requestIdFactory?: () => string;
  endpoint?: string;
}
export interface CmsApiListFilters {
  type?: "page" | "project" | "experience" | "achievement" | "article";
  status?: "draft" | "review" | "published" | "archived";
  locale?: "ar" | "en" | "ru";
  search?: string;
  limit?: number;
  cursor?: string;
}
export declare class CmsApiError extends Error {
  status: number;
  code: string;
  details: unknown;
  requestId: string | null;
  constructor(input: { status: number; code?: string; message?: string; details?: unknown; requestId?: string | null });
}
export declare class CmsApiClient {
  constructor(options: CmsApiClientOptions);
  list(filters?: CmsApiListFilters): Promise<unknown>;
  get(id: string): Promise<unknown>;
  versions(id: string, limit?: number): Promise<unknown>;
  audit(id: string, limit?: number): Promise<unknown>;
  createDraft(document: unknown, options?: CmsApiRequestOptions): Promise<unknown>;
  importDrafts(documents: unknown[], options?: CmsApiRequestOptions): Promise<unknown>;
  saveDraft(id: string, patch: unknown, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
  submitForReview(id: string, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
  withdrawFromReview(id: string, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
  publish(id: string, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
  archive(id: string, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
  restoreArchived(id: string, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
  reorder(type: "project" | "article", ids: string[], options?: CmsApiRequestOptions): Promise<{ type: "project" | "article"; ids: string[] }>;
  restoreVersion(id: string, sourceVersion: number, expectedVersion: number, options?: CmsApiRequestOptions): Promise<unknown>;
}
