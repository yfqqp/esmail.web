import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site";

const locales = ["ar", "en", "ru"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const projectRoutes = ["/projects/smart-tank", "/projects/smart-farm", "/projects/doctor-assistant-robot", "/projects/safe-home", "/projects/autonomous-navigation-robot"];
  const routes = ["", "/about", "/projects", "/experience", "/contact", "/legal/privacy", "/legal/terms", ...projectRoutes];

  return locales.flatMap((locale) =>
    routes.map((route) => ({
      url: `${siteUrl}/${locale}${route}`,
      changeFrequency: route ? "monthly" as const : "weekly" as const,
      priority: route === "" ? 1 : route === "/projects" ? 0.9 : route.startsWith("/projects/") ? 0.8 : 0.7,
      alternates: {
        languages: {
          ...Object.fromEntries(
            locales.map((alternate) => [alternate, `${siteUrl}/${alternate}${route}`])
          ),
          "x-default": `${siteUrl}/en${route}`
        }
      }
    }))
  );
}
