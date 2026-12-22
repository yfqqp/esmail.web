import type { MetadataRoute } from "next";

const siteUrl = "https://yfqqp.github.io/esmail.web";
const locales = ["ar", "en", "ru"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["", "/about"];
  return locales.flatMap((locale) =>
    routes.map((route) => ({
      url: `${siteUrl}/${locale}${route}`,
      lastModified: new Date(),
      changeFrequency: route ? "monthly" as const : "weekly" as const,
      priority: route ? 0.7 : 1,
      alternates: {
        languages: Object.fromEntries(
          locales.map((alternate) => [alternate, `${siteUrl}/${alternate}${route}`])
        )
      }
    }))
  );
}