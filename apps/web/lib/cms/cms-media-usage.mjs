const TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const STATUSES = new Set(["draft", "review", "published", "archived"]);

function safeImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
    url.hash = "";
    return url.href;
  } catch { return null; }
}

/** Group exact cover URL references; never infer that unseen provider assets are unused. */
export function buildCmsMediaUsage(documents, locale = "en") {
  if (!Array.isArray(documents)) throw new TypeError("CMS documents must be an array.");
  if (!["ar", "en", "ru"].includes(locale)) throw new TypeError("A supported locale is required.");
  const grouped = new Map();
  for (const document of documents) {
    if (!document || typeof document.id !== "string" || !document.id || !TYPES.has(document.type) ||
        typeof document.slug !== "string" || !STATUSES.has(document.status)) continue;
    const url = safeImageUrl(document.coverImage?.url);
    if (!url) continue;
    const translation = document.translations?.[locale] || {};
    const title = typeof translation.title === "string" && translation.title.trim()
      ? translation.title.trim()
      : document.slug;
    const current = grouped.get(url) || {
      url,
      alt: typeof document.coverImage.alt === "string" ? document.coverImage.alt : "",
      width: Number.isSafeInteger(document.coverImage.width) ? document.coverImage.width : undefined,
      height: Number.isSafeInteger(document.coverImage.height) ? document.coverImage.height : undefined,
      mimeType: typeof document.coverImage.mimeType === "string" ? document.coverImage.mimeType : undefined,
      documents: []
    };
    current.documents.push(Object.freeze({
      id: document.id,
      type: document.type,
      slug: document.slug,
      status: document.status,
      title
    }));
    grouped.set(url, current);
  }
  return Object.freeze([...grouped.values()]
    .map((asset) => Object.freeze({ ...asset, documents: Object.freeze(asset.documents.sort((a, b) => a.title.localeCompare(b.title))) }))
    .sort((a, b) => b.documents.length - a.documents.length || a.url.localeCompare(b.url)));
}
