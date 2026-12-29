const TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const STATUSES = new Set(["draft", "review", "published", "archived"]);
const ASSET_ID = /^asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const INLINE_IMAGE = /!\[([^\]\n]{0,300})\]\((https?:\/\/[^\s)]+)(?:\s+"(asset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")?\)/g;

function safeImageUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.port) return null;
    url.hash = "";
    return url.href;
  } catch { return null; }
}

/** Parse Markdown image references. Stable IDs are accepted only when explicitly stored in the title field. */
export function parseCmsBodyImages(body) {
  if (typeof body !== "string") return [];
  return [...body.matchAll(INLINE_IMAGE)].flatMap((match, index) => {
    const url = safeImageUrl(match[2]);
    if (!url) return [];
    const assetId = ASSET_ID.test(match[3] || "") ? match[3] : undefined;
    return [Object.freeze({ index, alt: match[1], url, assetId, source: assetId ? "verified-linked" : "url-only", token: match[0] })];
  });
}

/**
 * Replace one parsed image placement, not merely the first matching Markdown token.
 * This matters when the same image URL and alt text appear more than once.
 */
export function replaceCmsBodyImageToken(body, imageIndex, replacement) {
  if (typeof body !== "string" || typeof replacement !== "string" || !Number.isInteger(imageIndex) || imageIndex < 0) return body;
  const images = parseCmsBodyImages(body);
  const target = images[imageIndex];
  if (!target) return body;
  const occurrence = images.slice(0, imageIndex).filter((image) => image.token === target.token).length;
  let cursor = 0;
  let position = -1;
  for (let count = 0; count <= occurrence; count += 1) {
    position = body.indexOf(target.token, cursor);
    if (position < 0) return body;
    cursor = position + target.token.length;
  }
  return body.slice(0, position) + replacement + body.slice(position + target.token.length);
}

/**
 * Split a CMS Markdown body into ordered text and image blocks.
 * Image tokens are matched in source order so repeated identical Markdown tokens remain distinct.
 */
export function splitCmsBodyImages(body) {
  if (typeof body !== "string" || !body.trim()) return [];
  const normalized = body.replace(/\r\n?/g, "\n");
  const images = parseCmsBodyImages(normalized);
  if (!images.length) return [{ type: "text", value: normalized.trim() }];
  const blocks = [];
  let cursor = 0;
  for (const image of images) {
    const position = normalized.indexOf(image.token, cursor);
    if (position < 0) continue;
    const before = normalized.slice(cursor, position).trim();
    if (before) blocks.push({ type: "text", value: before });
    blocks.push({ type: "image", value: image.url, alt: image.alt, assetId: image.assetId, source: image.source });
    cursor = position + image.token.length;
  }
  const tail = normalized.slice(cursor).trim();
  if (tail) blocks.push({ type: "text", value: tail });
  return blocks;
}

/** Index references from the supplied CMS result set. Stable verified IDs win; URL matching is legacy fallback only. */
export function buildCmsMediaUsage(documents, locale = "en") {
  if (!Array.isArray(documents)) throw new TypeError("CMS documents must be an array.");
  const locales = locale === "all" ? ["ar", "en", "ru"] : [locale];
  if (locales.some(value => !["ar", "en", "ru"].includes(value))) throw new TypeError("A supported locale or all is required.");
  const grouped = new Map();
  for (const document of documents) {
    if (!document || typeof document.id !== "string" || !document.id || !TYPES.has(document.type) ||
        typeof document.slug !== "string" || !STATUSES.has(document.status)) continue;
    const references = [];
    const coverTranslation = document.translations?.[locales[0]] || {};
    const coverTitle = typeof coverTranslation.title === "string" && coverTranslation.title.trim() ? coverTranslation.title.trim() : document.slug;
    if (document.coverImage) references.push({ ...document.coverImage, position: "cover", fieldPath: "coverImage", locale: null, title: coverTitle });
    for (const language of locales) {
      const translation = document.translations?.[language] || {};
      const title = typeof translation.title === "string" && translation.title.trim() ? translation.title.trim() : document.slug;
      for (const [index, inline] of parseCmsBodyImages(translation.body).entries()) {
        references.push({ ...inline, position: "body", fieldPath: `translations.${language}.body#image-${index + 1}`, locale: language, title });
      }
    }
    for (const reference of references) {
      const url = safeImageUrl(reference.url);
      const assetId = typeof reference.assetId === "string" && ASSET_ID.test(reference.assetId) ? reference.assetId : null;
      if (!url) continue;
      const source = assetId ? "verified-linked" : "url-only";
      const key = assetId ? "id:" + assetId : "url:" + url;
      const current = grouped.get(key) || {
        key, assetId: assetId || undefined, url, source,
        alt: typeof reference.alt === "string" ? reference.alt : "",
        width: Number.isSafeInteger(reference.width) && reference.width > 0 ? reference.width : undefined,
        height: Number.isSafeInteger(reference.height) && reference.height > 0 ? reference.height : undefined,
        mimeType: typeof reference.mimeType === "string" ? reference.mimeType : undefined,
        documents: [],
        usageCount: 0
      };
      let usageDocument = current.documents.find(item => item.id === document.id);
      if (!usageDocument) {
        const firstTitle = reference.title || document.slug;
        usageDocument = { id: document.id, type: document.type, slug: document.slug, status: document.status, title: firstTitle, usages: [] };
        current.documents.push(usageDocument);
      }
      usageDocument.usages.push(Object.freeze({ position: reference.position, fieldPath: reference.fieldPath, locale: reference.locale ?? null, alt: typeof reference.alt === "string" ? reference.alt : "" }));
      current.usageCount += 1;
      grouped.set(key, current);
    }
  }
  return Object.freeze([...grouped.values()]
    .map(asset => Object.freeze({
      ...asset,
      documents: Object.freeze(asset.documents.map(document => Object.freeze({ ...document, usages: Object.freeze(document.usages) })))
    }))
    .sort((a, b) => b.documents.length - a.documents.length || b.usageCount - a.usageCount || a.key.localeCompare(b.key)));
}

/** Export one CSV row per real placement so repeated uses and locales remain independently auditable. */
export function serializeCmsMediaUsageCsv(assets) {
  if (!Array.isArray(assets)) throw new TypeError("CMS media usage must be an array.");
  const columns = ["asset_id", "image_url", "alt_text", "mime_type", "width", "height", "link_type", "document_id", "content_type", "slug", "document_title", "status", "locale", "position", "field_path"];
  const cell = (value) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[\s\u0000-\u001f]*[=+@-]/u.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const rows = [columns];
  for (const asset of assets) {
    if (!asset || typeof asset.url !== "string" || !Array.isArray(asset.documents)) {
      throw new TypeError("CMS media usage contains an invalid asset.");
    }
    for (const document of asset.documents) {
      if (!document || typeof document.id !== "string" || !Array.isArray(document.usages)) {
        throw new TypeError("CMS media usage contains an invalid document reference.");
      }
      for (const usage of document.usages) {
        rows.push([
          asset.assetId, asset.url, usage.alt, asset.mimeType, asset.width, asset.height,
          asset.source, document.id, document.type, document.slug, document.title, document.status,
          usage.locale, usage.position, usage.fieldPath
        ]);
      }
    }
  }
  return "\\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\\r\\n");
}
