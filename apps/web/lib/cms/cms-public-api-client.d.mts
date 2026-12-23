export type CmsPublicLocale = "ar" | "en" | "ru";
export type CmsPublicContentType = "page" | "project" | "experience" | "achievement" | "article";
export interface CmsPublicContentSummary {
  type: CmsPublicContentType;
  slug: string;
  locale: CmsPublicLocale;
  title: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  coverImage: string | null;
  tags: string[];
  publishedAt: string | null;
}
export interface CmsPublicContentDetail extends CmsPublicContentSummary { body: unknown }
export interface CmsPublicContentPage {
  items: CmsPublicContentSummary[];
  total: number;
  nextCursor: string | null;
}
export interface CmsPublicApiClientOptions {
  fetchImpl?: typeof fetch;
  endpoint?: string;
  timeoutMs?: number;
}
export declare class CmsPublicApiError extends Error {
  status: number;
  code: string;
  requestId: string | null;
  constructor(input: { status?: number; code?: string; message?: string; requestId?: string | null });
}
export declare class CmsPublicApiClient {
  constructor(options?: CmsPublicApiClientOptions);
  listPublished(input: {
    locale: CmsPublicLocale;
    type?: CmsPublicContentType;
    search?: string;
    limit?: number;
    cursor?: string;
  }): Promise<CmsPublicContentPage>;
  getPublishedBySlug(input: {
    type: CmsPublicContentType;
    slug: string;
    locale: CmsPublicLocale;
  }): Promise<CmsPublicContentDetail>;
}
