import { validateContentDocument } from "./content-schema.mjs";

const LOCALES = Object.freeze(["ar", "en", "ru"]);
const ROUTES = Object.freeze({
  page: "pages",
  project: "projects",
  experience: "experience",
  achievement: "achievements",
  article: "articles",
});
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function getBaseUrl(value) {
  if (typeof value !== "string" || value.trim() !== value || value.length > 2048) {
    throw new TypeError("A valid canonical site URL is required.");
  }
  let url;
  try { url = new URL(value); } catch { throw new TypeError("The canonical site URL must be absolute."); }
  const localHttp = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((!localHttp && url.protocol !== "https:") || url.username || url.password || url.search || url.hash) {
    throw new TypeError("The canonical site URL must use HTTPS and cannot contain credentials, query or fragment.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}

function getCanonicalUrl(document, locale, siteUrl) {
  if (!LOCALES.includes(locale)) throw new TypeError("Unsupported structured-data locale.");
  const base = getBaseUrl(siteUrl);
  const route = ROUTES[document.type];
  if (!route) throw new TypeError("Unsupported CMS content type.");
  return new URL(`/${locale}/${route}/${encodeURIComponent(document.slug)}`, base).toString();
}

function assertPublishedDocument(document) {
  if (!isRecord(document) || document.status !== "published") {
    throw new TypeError("Only published CMS documents can produce structured data.");
  }
  const issues = validateContentDocument(document);
  if (issues.length) {
    const error = new TypeError("CMS document failed validation; structured data was not generated.");
    error.code = "CMS_STRUCTURED_DATA_DOCUMENT_INVALID";
    error.issues = issues;
    throw error;
  }
}

export function createCmsStructuredData(document, locale, siteUrl) {
  if (!LOCALES.includes(locale)) throw new TypeError("Unsupported structured-data locale.");
  assertPublishedDocument(document);
  const translation = document.translations[locale];
  if (!isRecord(translation)) throw new TypeError("The requested locale has no published translation.");
  const url = getCanonicalUrl(document, locale, siteUrl);
  const name = translation.seoTitle?.trim() || translation.title.trim();
  const description = translation.seoDescription?.trim() || translation.summary.trim();
  const image = document.coverImage?.url ? new URL(document.coverImage.url, getBaseUrl(siteUrl)).toString() : undefined;
  const data = {
    "@context": "https://schema.org",
    "@type": document.type === "article" ? "Article" : document.type === "page" ? "WebPage" : "CreativeWork",
    "@id": url + "#content",
    url,
    name,
    headline: name,
    description,
    inLanguage: locale,
    dateModified: document.updatedAt,
  };
  if (image) data.image = image;
  if (document.publishedAt) data.datePublished = document.publishedAt;
  if (document.type === "article") {
    data.mainEntityOfPage = { "@type": "WebPage", "@id": url };
    data.author = { "@type": "Organization", name: "QAMARIYA", url: getBaseUrl(siteUrl).toString() };
    data.publisher = { "@type": "Organization", name: "QAMARIYA", url: getBaseUrl(siteUrl).toString() };
  }
  return data;
}

export function serializeCmsStructuredData(data) {
  if (!isRecord(data) || data["@context"] !== "https://schema.org" || typeof data["@type"] !== "string") {
    throw new TypeError("A Schema.org structured-data object is required.");
  }
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function createCmsStructuredDataScript(document, locale, siteUrl) {
  return serializeCmsStructuredData(createCmsStructuredData(document, locale, siteUrl));
}
