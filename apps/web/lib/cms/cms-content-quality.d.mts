export type CmsContentQualitySeverity = "blocker" | "warning";
export interface CmsContentQualityIssue { code: string; field: string; severity: CmsContentQualitySeverity; locale: "ar" | "en" | "ru" | null }
export interface CmsContentQualityLocaleReport { locale: "ar" | "en" | "ru"; score: number; ready: boolean; issues: readonly CmsContentQualityIssue[] }
export interface CmsContentQualityReport { ready: boolean; locales: readonly CmsContentQualityLocaleReport[]; issues: readonly CmsContentQualityIssue[]; blockerCount: number; warningCount: number }
export function evaluateCmsContentQuality(document: { id: string; translations: Partial<Record<"ar" | "en" | "ru", { title?: string; summary?: string; body?: string; seoTitle?: string; seoDescription?: string }>>; coverImage?: { alt?: string } | null; tags?: string[] }): CmsContentQualityReport;
