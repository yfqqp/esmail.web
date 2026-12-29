export type CmsLocale = "ar" | "en" | "ru";
export type CmsContentType = "page" | "project" | "experience" | "achievement" | "article";
export type CmsStatus = "draft" | "review" | "published" | "archived";

export interface CmsTranslation {
  title: string;
  summary: string;
  body: string;
  seoTitle?: string;
  seoDescription?: string;
}
export interface CmsAsset {
  url: string;
  alt: string;
  width?: number;
  height?: number;
  mimeType?: string;
  /** Verified Cloudinary public ID returned by the server-side verification step. */
  assetId?: string;
}
export interface CmsContentDocument {
  id: string;
  type: CmsContentType;
  slug: string;
  status: CmsStatus;
  version: number;
  translations: Partial<Record<CmsLocale, CmsTranslation>>;
  coverImage?: CmsAsset;
  tags?: string[];
  publishedAt?: string;
  publishedBy?: string;
  updatedAt: string;
  updatedBy: string;
}
export interface CmsValidationIssue {
  path: string;
  code: string;
  message: string;
}
export function validateLocalizedContent(value: unknown, options?: { requireAllLocales?: boolean }): CmsValidationIssue[];
export function validateContentDocument(value: unknown, options?: { requireAllLocales?: boolean }): CmsValidationIssue[];
export function validatePublishTransition(document: CmsContentDocument, actor: string): CmsValidationIssue[];
export const cmsContentConstants: {
  readonly LOCALES: readonly CmsLocale[];
  readonly STATUSES: readonly CmsStatus[];
  readonly CONTENT_TYPES: readonly CmsContentType[];
};
