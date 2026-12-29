import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site";
import { isIndexingAllowed } from "../lib/indexing-policy.mjs";

export default function robots(): MetadataRoute.Robots {
  const indexingAllowed = isIndexingAllowed();
  return {
    rules: [{
      userAgent: "*",
      allow: indexingAllowed ? "/" : undefined,
      disallow: indexingAllowed ? undefined : "/"
    }],
    sitemap: indexingAllowed ? siteUrl + "/sitemap.xml" : undefined
  };
}
