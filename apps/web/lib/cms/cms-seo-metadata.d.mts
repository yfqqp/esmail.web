import type { Metadata } from "next";

export interface CmsPublicSeoItem {
  type: "page" | "project" | "experience" | "achievement" | "article";
  slug: string;
  title: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  coverImage: string | null;
  publishedAt: string | null;
}
export declare function createCmsPublicSeoMetadata(
  item: CmsPublicSeoItem,
  locale: "ar" | "en" | "ru",
  siteUrl: string
): Metadata;
