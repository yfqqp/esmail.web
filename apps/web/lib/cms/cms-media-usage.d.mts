export type CmsMediaLocale = "ar" | "en" | "ru";
export type CmsMediaUsageDocument = {
  id: string;
  type: "page" | "project" | "experience" | "achievement" | "article";
  slug: string;
  status: "draft" | "review" | "published" | "archived";
  translations?: Partial<Record<CmsMediaLocale, { title?: string; body?: string }>>;
  coverImage?: { url: string; alt?: string; width?: number; height?: number; mimeType?: string; assetId?: string };
};
export type CmsMediaUsagePlacement = {
  position: "cover" | "body";
  fieldPath: string;
  locale: CmsMediaLocale | null;
  alt: string;
};
export type CmsMediaUsageAsset = {
  key: string;
  assetId?: string;
  url: string;
  source: "verified-linked" | "url-only";
  alt: string;
  width?: number;
  height?: number;
  mimeType?: string;
  usageCount: number;
  documents: ReadonlyArray<{
    id: string;
    type: CmsMediaUsageDocument["type"];
    slug: string;
    status: CmsMediaUsageDocument["status"];
    title: string;
    usages: ReadonlyArray<CmsMediaUsagePlacement>;
  }>;
};
export function parseCmsBodyImages(body: string): ReadonlyArray<{ index: number; alt: string; url: string; assetId?: string; source: "verified-linked" | "url-only"; token: string }>;
export function replaceCmsBodyImageToken(body: string, imageIndex: number, replacement: string): string;
export function splitCmsBodyImages(body: string): ReadonlyArray<{ type: "text"; value: string } | { type: "image"; value: string; alt: string; assetId?: string; source: "verified-linked" | "url-only" }>;
export function buildCmsMediaUsage(documents: CmsMediaUsageDocument[], locale?: CmsMediaLocale | "all"): ReadonlyArray<CmsMediaUsageAsset>;
export function serializeCmsMediaUsageCsv(assets: ReadonlyArray<CmsMediaUsageAsset>): string;
