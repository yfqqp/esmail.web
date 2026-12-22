import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site";

const isProduction = process.env.VERCEL_ENV === "production";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: isProduction ? "/" : undefined,
      disallow: isProduction ? undefined : "/"
    }],
    sitemap: isProduction ? `${siteUrl}/sitemap.xml` : undefined
  };
}
