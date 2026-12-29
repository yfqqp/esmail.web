export type CmsContentQualitySeverity = "blocker" | "warning";
export interface CmsContentQualityIssue { code: string; field: string; severity: CmsContentQualitySeverity; locale: "ar" | "en" | "ru" | null }
export interface CmsContentQualityLocaleReport { locale: "ar" | "en" | "ru"; score: number; ready: boolean; issues: readonly CmsContentQualityIssue[] }
export interface CmsContentQualityReport { ready: boolean; locales: readonly CmsContentQualityLocaleReport[]; issues: readonly CmsContentQualityIssue[]; blockerCount: number; warningCount: number }
export interface CmsContentQualityQueueItem { type: string; documentId: string; slug: string; title: string; status: string; blockerCount: number; warningCount: number; averageScore: number; missingLocales: readonly ("ar" | "en" | "ru")[]; issueCodes: readonly string[]; issues: readonly CmsContentQualityIssue[]; updatedAt: string }
export function evaluateCmsContentQuality(document: unknown): CmsContentQualityReport;
export function buildCmsContentQualityQueue(documents: readonly { id: string; type?: string; status?: string; slug?: string; updatedAt?: string; translations: Partial<Record<"ar" | "en" | "ru", { title?: string; summary?: string; body?: string; seoTitle?: string; seoDescription?: string }>>; coverImage?: { alt?: string } | null; tags?: string[] }[], locale?: "ar" | "en" | "ru"): CmsContentQualityQueueItem[];

export type CmsContentQualityQueueFilter = "all" | "blocked" | "warnings" | "duplicates";
export interface CmsContentQualityQueueSummary { total: number; blocked: number; warningsOnly: number; averageScore: number; missingByLocale: Readonly<Record<"ar" | "en" | "ru", number>> }
export function filterCmsContentQualityQueue(queue: readonly CmsContentQualityQueueItem[], options?: { filter?: CmsContentQualityQueueFilter; query?: string }): CmsContentQualityQueueItem[];
export function summarizeCmsContentQualityQueue(queue: readonly CmsContentQualityQueueItem[]): CmsContentQualityQueueSummary;

export function serializeCmsContentQualityQueueCsv(queue: readonly CmsContentQualityQueueItem[]): string;


export interface CmsContentQualityAuditItem {
 documentId: string; type: string; slug: string; title: string; status: string; ready: boolean;
 blockerCount: number; warningCount: number; averageScore: number;
 missingLocales: readonly ("ar" | "en" | "ru")[];
 issues: readonly CmsContentQualityIssue[]; updatedAt: string;
}
export interface CmsContentQualityDuplicateTitleGroup { type: string; locale: "ar" | "en" | "ru"; title: string; documentIds: readonly string[] }
export interface CmsContentQualityDuplicateSlugGroup { type: string; slug: string; documentIds: readonly string[] }
export interface CmsContentQualityAuditReport {
 schemaVersion: 1;
 locale: "ar" | "en" | "ru";
 summary: Readonly<{
  total: number; ready: number; blocked: number; warningsOnly: number; averageScore: number; readinessRate: number;
  missingByLocale: Readonly<Record<"ar" | "en" | "ru", number>>;
  byStatus: Readonly<Record<string, number>>;
  byType: Readonly<Record<string, number>>;
  duplicateTitleGroups: number;
  duplicateSlugGroups: number;
 }>;
 topIssues: readonly { code: string; count: number }[];
 duplicateTitleGroups: readonly CmsContentQualityDuplicateTitleGroup[];
 duplicateSlugGroups: readonly CmsContentQualityDuplicateSlugGroup[];
 items: readonly CmsContentQualityAuditItem[];
}
export function buildCmsContentQualityReport(documents: readonly { id: string; type?: string; status?: string; slug?: string; updatedAt?: string; translations: Partial<Record<"ar" | "en" | "ru", { title?: string; summary?: string; body?: string; seoTitle?: string; seoDescription?: string }>>; coverImage?: { alt?: string } | null; tags?: string[] }[], locale?: "ar" | "en" | "ru"): CmsContentQualityAuditReport;
export function serializeCmsContentQualityReport(report: CmsContentQualityAuditReport): string;

export function serializeCmsContentQualityReportCsv(report: CmsContentQualityAuditReport): string;
