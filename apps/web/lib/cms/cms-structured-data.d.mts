export type CmsStructuredDataType = "Article" | "WebPage" | "CreativeWork";
export interface CmsStructuredData {
  "@context": "https://schema.org";
  "@type": CmsStructuredDataType;
  "@id": string;
  url: string;
  name: string;
  headline: string;
  description: string;
  inLanguage: "ar" | "en" | "ru";
  dateModified?: string;
  datePublished?: string;
  image?: string;
  mainEntityOfPage?: { "@type": "WebPage"; "@id": string };
  author?: { "@type": "Organization"; name: string; url: string };
  publisher?: { "@type": "Organization"; name: string; url: string };
}
export interface CmsPublicStructuredDataItem {
  type: "page" | "project" | "experience" | "achievement" | "article";
  slug: string;
  locale: "ar" | "en" | "ru";
  title: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  coverImage: string | null;
  publishedAt: string | null;
}
export function createCmsStructuredData(document: unknown, locale: "ar" | "en" | "ru", siteUrl: string): CmsStructuredData;
export function createCmsPublicStructuredData(item: CmsPublicStructuredDataItem, locale: "ar" | "en" | "ru", siteUrl: string): CmsStructuredData;
export function serializeCmsStructuredData(data: CmsStructuredData): string;
export function createCmsStructuredDataScript(document: unknown, locale: "ar" | "en" | "ru", siteUrl: string): string;
export function createCmsPublicStructuredDataScript(item: CmsPublicStructuredDataItem, locale: "ar" | "en" | "ru", siteUrl: string): string;
