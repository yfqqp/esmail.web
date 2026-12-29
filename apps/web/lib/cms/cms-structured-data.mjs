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


const PUBLIC_CONTENT_TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
function isSafePublicAsset(value) {
  if (value === null) return true;
  if (typeof value !== "string" || value.length > 2048 || value.trim() !== value ||
      value.includes("\\") || /[\u0000-\u0020\u007f]/.test(value) || value.startsWith("//")) return false;
  if (value.startsWith("/")) {
    if (/%(?:2f|5c)/i.test(value)) return false;
    try { return !decodeURIComponent(value).split("/").some(part => part === "." || part === ".."); } catch { return false; }
  }
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

/** Structured data from the sanitized, published-only public API DTO. */
export function createCmsPublicStructuredData(item, locale, siteUrl) {
  if (!isRecord(item) || !PUBLIC_CONTENT_TYPES.has(item.type) ||
      typeof item.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) || item.slug.length > 120 ||
      !LOCALES.includes(locale) || !LOCALES.includes(item.locale) || item.locale !== locale ||
      typeof item.title !== "string" || !item.title.trim() || item.title.length > 90 ||
      typeof item.summary !== "string" || item.summary.length > 180 ||
      typeof item.seoTitle !== "string" || item.seoTitle.length > 60 ||
      typeof item.seoDescription !== "string" || item.seoDescription.length > 160 ||
      !(item.coverImage === null || isSafePublicAsset(item.coverImage)) ||
      !(item.publishedAt === null || typeof item.publishedAt === "string" && !Number.isNaN(Date.parse(item.publishedAt)))) {
    throw new TypeError("Invalid published public CMS DTO; structured data was not generated.");
  }
  const route = ROUTES[item.type];
  const base = getBaseUrl(siteUrl);
  const url = new URL(`/${locale}/${route}/${item.slug}`, base).toString();
  const name = item.seoTitle.trim() || item.title.trim();
  const description = item.seoDescription.trim() || item.summary.trim();
  const data = {
    "@context": "https://schema.org",
    "@type": item.type === "article" ? "Article" : item.type === "page" ? "WebPage" : "CreativeWork",
    "@id": url + "#content",
    url,
    name,
    headline: name,
    description,
    inLanguage: locale
  };
  if (item.coverImage) data.image = new URL(item.coverImage, base).toString();
  if (item.publishedAt) data.datePublished = item.publishedAt;
  if (item.type === "article") {
    data.mainEntityOfPage = { "@type": "WebPage", "@id": url };
    data.author = { "@type": "Organization", name: "QAMARIYA", url: base.toString() };
    data.publisher = { "@type": "Organization", name: "QAMARIYA", url: base.toString() };
  }
  return data;
}

export function createCmsPublicStructuredDataScript(item, locale, siteUrl) {
  return serializeCmsStructuredData(createCmsPublicStructuredData(item, locale, siteUrl));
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
