import type { Metadata } from "next";
import { getCmsPublicContent } from "./cms-public-content";
import { createCmsPublicSeoMetadata } from "./cms-seo-metadata.mjs";
import { siteUrl } from "../site";

type Locale = "ar" | "en" | "ru";
type ContentType = "page" | "project" | "experience" | "achievement" | "article";

/**
 * Resolve SEO metadata from the published-only API. React request memoization
 * shares the same read with the server-rendered page. Fail closed to noindex.
 */
export async function getCmsPublicMetadata(input: {
  locale: Locale;
  type: ContentType;
  slug: string;
  fallbackTitle: string;
}): Promise<Metadata> {
  const fallback: Metadata = { title: input.fallbackTitle, robots: { index: false, follow: true } };
  let item;
  try { item = await getCmsPublicContent(input); } catch { return fallback; }
  if (!item) return fallback;
  try {
    return createCmsPublicSeoMetadata(item, input.locale, siteUrl) as Metadata;
  } catch {
    return fallback;
  }
}
