import { validateContentDocument } from "./content-schema.mjs";

const LOCALES = Object.freeze(["ar", "en", "ru"]);
const ROUTES = Object.freeze({
  page: (slug) => "/pages/" + slug,
  project: (slug) => "/projects/" + slug,
  experience: (slug) => "/experience/" + slug,
  achievement: (slug) => "/achievements/" + slug,
  article: (slug) => "/articles/" + slug
});
const PRIORITY = Object.freeze({ page: 0.7, project: 0.8, experience: 0.6, achievement: 0.6, article: 0.7 });
const FREQUENCY = Object.freeze({ page: "monthly", project: "yearly", experience: "yearly", achievement: "yearly", article: "monthly" });

function normalizeSiteUrl(value) {
  if (typeof value !== "string" || value.trim() !== value || value.length > 2048) throw new TypeError("A valid sitemap site URL is required.");
  let url;
  try { url = new URL(value); } catch { throw new TypeError("Sitemap site URL must be absolute."); }
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((!localHttp && url.protocol !== "https:") || url.username || url.password || url.search || url.hash) {
    throw new TypeError("Sitemap site URL must use HTTPS and cannot contain credentials, query or fragment.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}

/**
 * Produces Next.js MetadataRoute.Sitemap-compatible entries for validated published CMS records.
 * Only content with a translation in the published document is emitted; unpublished records are ignored.
 */
export function createCmsSitemapEntries(documents, siteUrl) {
  if (!Array.isArray(documents) || documents.length > 10000) throw new TypeError("CMS sitemap input must be an array of at most 10,000 documents.");
  const base = normalizeSiteUrl(siteUrl);
  const published = documents.filter((document) => document?.status === "published");
  const errors = published.flatMap((document, index) => {
    const issues = validateContentDocument(document);
    return issues.map((issue) => ({ index, ...issue }));
  });
  if (errors.length) {
    const error = new TypeError("Published CMS records failed validation; sitemap generation was aborted.");
    error.code = "CMS_SITEMAP_DOCUMENT_INVALID";
    error.issues = errors;
    throw error;
  }

  const entries = [];
  const seen = new Set();
  for (const document of published) {
    const route = ROUTES[document.type];
    if (!route) continue;
    const path = route(document.slug);
    const languages = Object.fromEntries(LOCALES.map((locale) => [
      locale,
      new URL("/" + locale + path, base).toString()
    ]));
    languages["x-default"] = languages.en;
    const lastModified = document.updatedAt ? new Date(document.updatedAt) : undefined;

    for (const locale of LOCALES) {
      if (!document.translations?.[locale]) continue;
      const url = new URL("/" + locale + path, base).toString();
      if (seen.has(url)) {
        const error = new TypeError("Duplicate published CMS canonical URL detected.");
        error.code = "CMS_SITEMAP_DUPLICATE_URL";
        throw error;
      }
      seen.add(url);
      entries.push({
        url,
        ...(lastModified ? { lastModified } : {}),
        changeFrequency: FREQUENCY[document.type],
        priority: PRIORITY[document.type],
        alternates: { languages }
      });
    }
  }
  return entries;
}
