const LOCALES = Object.freeze(["ar", "en", "ru"]);
const BASE_ROUTES = Object.freeze([
  "", "/about", "/projects", "/experience", "/articles", "/pages",
  "/achievements", "/contact", "/legal/privacy", "/legal/terms",
  "/projects/smart-tank", "/projects/smart-farm",
  "/projects/doctor-assistant-robot", "/projects/safe-home",
  "/projects/autonomous-navigation-robot"
]);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function parseBaseUrl(value) {
  if (typeof value !== "string" || value.trim() !== value || value.length > 2048) {
    throw new TypeError("A valid static sitemap site URL is required.");
  }
  let url;
  try { url = new URL(value); } catch { throw new TypeError("Static sitemap site URL must be absolute."); }
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((!localHttp && url.protocol !== "https:") || url.username || url.password || url.search || url.hash) {
    throw new TypeError("Static sitemap site URL must use HTTPS without credentials, query or fragment.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}

function routeList(achievementSlugs) {
  if (!Array.isArray(achievementSlugs) || achievementSlugs.length > 500 ||
      achievementSlugs.some((slug) => typeof slug !== "string" || slug.length > 120 || !SLUG.test(slug)) ||
      new Set(achievementSlugs).size !== achievementSlugs.length) {
    throw new TypeError("Static sitemap achievement slugs must be unique safe slugs.");
  }
  return [...BASE_ROUTES, ...achievementSlugs.map((slug) => "/achievements/" + slug)];
}

function localizedUrl(base, locale, route) {
  return new URL(base.pathname + "/" + locale + route, base.origin).toString();
}

export function createStaticSitemapEntries(siteUrl, achievementSlugs = []) {
  const base = parseBaseUrl(siteUrl);
  const routes = routeList(achievementSlugs);
  return LOCALES.flatMap((locale) => routes.map((route) => {
    const languages = Object.fromEntries(LOCALES.map((code) => [
      code, localizedUrl(base, code, route)
    ]));
    languages["x-default"] = languages.en;
    const projectDetail = route.startsWith("/projects/");
    return {
      url: localizedUrl(base, locale, route),
      changeFrequency: route === "" ? "weekly" : "monthly",
      priority: route === "" ? 1 : route === "/projects" ? 0.9 : projectDetail ? 0.8 : 0.7,
      alternates: { languages }
    };
  }));
}

function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function serializeStaticSitemapXml(siteUrl, achievementSlugs = []) {
  const entries = createStaticSitemapEntries(siteUrl, achievementSlugs);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
  ];
  for (const entry of entries) {
    lines.push("  <url>", "    <loc>" + escapeXml(entry.url) + "</loc>");
    for (const [locale, href] of Object.entries(entry.alternates.languages)) {
      lines.push('    <xhtml:link rel="alternate" hreflang="' + escapeXml(locale) + '" href="' + escapeXml(href) + '" />');
    }
    lines.push("    <changefreq>" + entry.changeFrequency + "</changefreq>");
    lines.push("    <priority>" + entry.priority.toFixed(1) + "</priority>");
    lines.push("  </url>");
  }
  lines.push("</urlset>", "");
  return lines.join("\n");
}
