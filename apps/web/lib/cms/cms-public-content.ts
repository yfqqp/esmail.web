import { cache } from "react";
import { CmsPublicApiClient, CmsPublicApiError, type CmsPublicContentDetail, type CmsPublicContentType, type CmsPublicLocale } from "./cms-public-api-client.mjs";
import { resolveCmsPublicOrigin } from "./cms-public-origin.mjs";

const loadPublishedContent = cache(async (
  locale: CmsPublicLocale,
  type: CmsPublicContentType,
  slug: string
): Promise<CmsPublicContentDetail | null> => {
  try {
    const base = resolveCmsPublicOrigin({
      configuredOrigin: process.env.QAMARIYA_CMS_PUBLIC_ORIGIN ?? process.env.NEXT_PUBLIC_SITE_URL,
      vercelHost: process.env.VERCEL_URL,
      nodeEnv: process.env.NODE_ENV
    });
    const client = new CmsPublicApiClient({
      timeoutMs: 1800,
      fetchImpl: (path, init) => fetch(new URL((String(path).startsWith("/") ? String(path).slice(1) : String(path)), base), init)
    });
    return await client.getPublishedBySlug({ locale, type, slug });
  } catch (error) {
    if (error instanceof CmsPublicApiError && error.status === 404) return null;
    throw error;
  }
});

/** Request-memoized published content shared by metadata and the rendered page. */
export function getCmsPublicContent(input: {
  locale: CmsPublicLocale;
  type: CmsPublicContentType;
  slug: string;
}): Promise<CmsPublicContentDetail | null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug) || input.slug.length > 120) return Promise.resolve(null);
  return loadPublishedContent(input.locale, input.type, input.slug);
}
