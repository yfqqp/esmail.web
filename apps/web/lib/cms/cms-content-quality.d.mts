export type CmsContentQualitySeverity = "blocker" | "warning";
export interface CmsContentQualityIssue { code: string; field: string; severity: CmsContentQualitySeverity; locale: "ar" | "en" | "ru" | null }
export interface CmsContentQualityLocaleReport { locale: "ar" | "en" | "ru"; score: number; ready: boolean; issues: readonly CmsContentQualityIssue[] }
export interface CmsContentQualityReport { ready: boolean; locales: readonly CmsContentQualityLocaleReport[]; issues: readonly CmsContentQualityIssue[]; blockerCount: number; warningCount: number }
export interface CmsContentQualityQueueItem { documentId: string; slug: string; title: string; status: string; blockerCount: number; warningCount: number; averageScore: number; missingLocales: readonly ("ar" | "en" | "ru")[]; issueCodes: readonly string[]; updatedAt: string }
export function evaluateCmsContentQuality(document: unknown): CmsContentQualityReport;
export function buildCmsContentQualityQueue(documents: readonly { id: string; status?: string; slug?: string; updatedAt?: string; translations: Partial<Record<"ar" | "en" | "ru", { title?: string; summary?: string; body?: string; seoTitle?: string; seoDescription?: string }>>; coverImage?: { alt?: string } | null; tags?: string[] }[], locale?: "ar" | "en" | "ru"): CmsContentQualityQueueItem[];

export type CmsContentQualityQueueFilter = "all" | "blocked" | "warnings";
export interface CmsContentQualityQueueSummary { total: number; blocked: number; warningsOnly: number; averageScore: number; missingByLocale: Readonly<Record<"ar" | "en" | "ru", number>> }
export function filterCmsContentQualityQueue(queue: readonly CmsContentQualityQueueItem[], options?: { filter?: CmsContentQualityQueueFilter; query?: string }): CmsContentQualityQueueItem[];
export function summarizeCmsContentQualityQueue(queue: readonly CmsContentQualityQueueItem[]): CmsContentQualityQueueSummary;

export function serializeCmsContentQualityQueueCsv(queue: readonly CmsContentQualityQueueItem[]): string;
