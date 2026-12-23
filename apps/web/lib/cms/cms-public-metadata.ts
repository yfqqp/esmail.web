import type { Metadata } from "next";
import { CmsPublicApiClient } from "./cms-public-api-client.mjs";
import { createCmsPublicSeoMetadata } from "./cms-seo-metadata.mjs";
import { siteUrl } from "../site";

type Locale = "ar" | "en" | "ru";
type ContentType = "page" | "project" | "experience" | "achievement" | "article";

/**
 * Resolve SEO metadata from the public, published-only CMS API at request time.
 * An unavailable CMS never turns a generic placeholder into an indexable page.
 */
export async function getCmsPublicMetadata(input: {
  locale: Locale;
  type: ContentType;
  slug: string;
  fallbackTitle: string;
}): Promise<Metadata> {
  const fallback: Metadata = {
    title: input.fallbackTitle,
    robots: { index: false, follow: true }
  };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug) || input.slug.length > 120) return fallback;

  try {
    const base = siteUrl.endsWith("/") ? siteUrl : siteUrl + "/";
    const client = new CmsPublicApiClient({
      timeoutMs: 1800,
      fetchImpl: (path, init) => fetch(new URL(String(path).replace(/^\/+/, ""), base), init)
    });
    const item = await client.getPublishedBySlug(input);
    return createCmsPublicSeoMetadata(item, input.locale, siteUrl) as Metadata;
  } catch {
    return fallback;
  }
}
