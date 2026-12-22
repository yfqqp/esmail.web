import type { CmsContentDocument, CmsLocale, CmsStatus, CmsContentType } from "./content-schema";

export const CMS_PREVIEW_LOCALES: readonly CmsLocale[];
export const CMS_PREVIEW_STATUSES: readonly CmsStatus[];
export const CMS_PREVIEW_TYPES: readonly CmsContentType[];

export interface CmsPreviewSummary {
  total: number;
  draft: number;
  review: number;
  published: number;
  archived: number;
  incompleteTranslations: number;
}
export interface CmsTranslationCompleteness {
  complete: number;
  total: 3;
  locales: CmsLocale[];
}
export interface CmsPreviewFilterOptions {
  query?: string;
  status?: CmsStatus | "all";
  type?: CmsContentType | "all";
  locale?: CmsLocale | "all";
  page?: number;
  pageSize?: number;
}
export interface CmsPreviewPage {
  items: CmsContentDocument[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}
export type CmsPreviewTranslationPatch = Partial<{
  title: string;
  summary: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
}>;

export function summarizeCmsDocuments(documents: readonly CmsContentDocument[]): CmsPreviewSummary;
export function isTranslationComplete(translation: unknown): boolean;
export function getCmsTranslationCompleteness(document: CmsContentDocument): CmsTranslationCompleteness;
export function filterCmsDocuments(documents: readonly CmsContentDocument[], options?: CmsPreviewFilterOptions): CmsPreviewPage;
export function updateCmsPreviewTranslation(
  document: CmsContentDocument,
  locale: CmsLocale,
  patch: CmsPreviewTranslationPatch,
  actor: string,
  now?: string
): CmsContentDocument;
export function submitCmsPreviewForReview(document: CmsContentDocument, actor: string, now?: string): CmsContentDocument;
export function restoreCmsPreviewArchived(document: CmsContentDocument, actor: string, now?: string): CmsContentDocument;
export function duplicateCmsPreviewDocument(document: CmsContentDocument, id: string, actor: string, now?: string): CmsContentDocument;
export function rejectCmsPreviewReview(document: CmsContentDocument, actor: string, now?: string): CmsContentDocument;
export function archiveCmsPreviewDocument(document: CmsContentDocument, actor: string, now?: string): CmsContentDocument;
export function createCmsPreviewDraft(id: string, actor: string, now?: string): Omit<CmsContentDocument, "updatedAt" | "updatedBy"> & { updatedAt: string; updatedBy: string };

export function restoreCmsPreviewVersion(
  document: CmsContentDocument,
  snapshot: CmsContentDocument,
  actor: string,
  now?: string
): CmsContentDocument;
