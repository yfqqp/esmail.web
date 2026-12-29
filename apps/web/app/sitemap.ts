import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site";
import { CmsPublicApiClient } from "../lib/cms/cms-public-api-client.mjs";
import { createPublishedCmsSitemapEntries } from "../lib/cms/cms-sitemap.mjs";
import { createStaticSitemapEntries } from "../lib/static-sitemap.mjs";
import { achievementSlugs } from "../lib/achievements.mjs";

function staticEntries(): MetadataRoute.Sitemap {
  return createStaticSitemapEntries(siteUrl, achievementSlugs) as MetadataRoute.Sitemap;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fallback = staticEntries();
  try {
    const base = siteUrl.endsWith("/") ? siteUrl : siteUrl + "/";
    const client = new CmsPublicApiClient({
      timeoutMs: 1800,
      fetchImpl: (path, init) => fetch(
        new URL(String(path).startsWith("/") ? String(path).slice(1) : String(path), base),
        init
      )
    });
    const dynamic = await createPublishedCmsSitemapEntries(client, siteUrl, { pageSize: 50, maxPages: 4 });
    const seen = new Set(fallback.map((entry) => entry.url));
    return [...fallback, ...dynamic.filter((entry) => !seen.has(entry.url))] as MetadataRoute.Sitemap;
  } catch {
    return fallback;
  }
}
