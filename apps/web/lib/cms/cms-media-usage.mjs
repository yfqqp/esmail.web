const TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const STATUSES = new Set(["draft", "review", "published", "archived"]);
const ASSET_ID = /^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;\nconst INLINE_IMAGE = /!\\[([^\\]\\n]{1,300})\\]\\((https?:\\/\\/[^\\s)]+)(?:\\s+"(asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")?\\)/g;\n\n/** Parse explicit CMS inline-image references. Asset IDs are never inferred from delivery URLs. */\nexport function parseCmsBodyImages(body) {\n  if (typeof body !== "string") return [];\n  return [...body.matchAll(INLINE_IMAGE)].flatMap((match, index) => {\n    const url = safeImageUrl(match[2]);\n    if (!url) return [];\n    return [Object.freeze({ index, alt: match[1], url, assetId: match[3] && ASSET_ID.test(match[3]) ? match[3] : undefined, source: match[3] && ASSET_ID.test(match[3]) ? "verified-linked" : "url-only", token: match[0] })];\n  });\n}

function safeImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
    url.hash = "";
    return url.href;
  } catch { return null; }
}

/** Index references from the supplied CMS result set. Stable verified IDs win; URL matching is legacy fallback only. */
export function buildCmsMediaUsage(documents, locale = "en") {
  if (!Array.isArray(documents)) throw new TypeError("CMS documents must be an array.");
  if (!["ar", "en", "ru"].includes(locale)) throw new TypeError("A supported locale is required.");
  const grouped = new Map();
  for (const document of documents) {
    if (!document || typeof document.id !== "string" || !document.id || !TYPES.has(document.type) ||
        typeof document.slug !== "string" || !STATUSES.has(document.status)) continue;
    const cover = document.coverImage;
    const url = safeImageUrl(cover?.url);
    const assetId = typeof cover?.assetId === "string" && ASSET_ID.test(cover.assetId) ? cover.assetId : null;
    if (!url) continue;
    const source = assetId ? "verified-linked" : "url-only";
    const key = assetId ? "id:" + assetId : "url:" + url;
    const translation = document.translations?.[locale] || {};
    const title = typeof translation.title === "string" && translation.title.trim()
      ? translation.title.trim()
      : document.slug;
    const current = grouped.get(key) || {
      key,
      assetId: assetId || undefined,
      url: url || undefined,
      source,
      alt: typeof cover?.alt === "string" ? cover.alt : "",
      width: Number.isSafeInteger(cover?.width) ? cover.width : undefined,
      height: Number.isSafeInteger(cover?.height) ? cover.height : undefined,
      mimeType: typeof cover?.mimeType === "string" ? cover.mimeType : undefined,
      documents: []
    };
    current.documents.push(Object.freeze({ id: document.id, type: document.type, slug: document.slug, status: document.status, title }));
    grouped.set(key, current);
  }
  return Object.freeze([...grouped.values()]
    .map((asset) => Object.freeze({ ...asset, documents: Object.freeze(asset.documents.sort((a, b) => a.title.localeCompare(b.title)).map(document => Object.freeze({ ...document, usages: Object.freeze(document.usages) }))) }))
    .sort((a, b) => b.documents.length - a.documents.length || a.key.localeCompare(b.key)));
}
