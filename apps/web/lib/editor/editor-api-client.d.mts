export interface EditorApiPage {
  id: string; slug: string; status: "draft"; version: number;
  updatedAt: string; updatedBy: string; nodes: unknown[];
}
export interface EditorApiList { items: EditorApiPage[]; total: number; nextCursor: string | null }
export interface EditorApiListOptions { limit?: number; cursor?: string; search?: string; signal?: AbortSignal }
export interface EditorApiRequestOptions { signal?: AbortSignal }
export declare class EditorApiError extends Error {
  status?: number; code?: string; actualVersion?: number; requestId: string | null;
}
export declare const editorApi: {
  list(options?: EditorApiListOptions): Promise<EditorApiList>;
  get(id: string, options?: EditorApiRequestOptions): Promise<EditorApiPage>;
  create(document: EditorApiPage, options?: EditorApiRequestOptions): Promise<EditorApiPage>;
  update(id: string, document: EditorApiPage, expectedVersion: number, options?: EditorApiRequestOptions): Promise<EditorApiPage>;
};
