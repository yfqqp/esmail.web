import { randomUUID } from "node:crypto";

const CONTENT_TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const LOCALES = new Set(["ar", "en", "ru"]);
const REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;
const MAX_LIMIT = 50;

function response(data, status, requestId) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "pragma": "no-cache",
      "vary": "Origin",
      "x-content-type-options": "nosniff",
      "x-request-id": requestId
    }
  });
}

function fail(code, message, status, requestId) {
  return response({ error: { code, message } }, status, requestId);
}

function publicFields(document, locale, detail) {
  const translation = document.translations?.[locale];
  if (!translation || document.status !== "published") return null;
  const result = {
    type: document.type,
    slug: document.slug,
    locale,
    title: translation.title,
    summary: translation.summary,
    seoTitle: translation.seoTitle ?? translation.title,
    seoDescription: translation.seoDescription ?? translation.summary,
    coverImage: document.coverImage?.url ?? null,
    tags: document.tags ?? [],
    publishedAt: document.publishedAt ?? null
  };
  if (detail) result.body = translation.body;
  return result;
}

/** Public read-only CMS boundary. It deliberately exposes no IDs, audit data or editor metadata. */
export function createCmsPublicHttpHandler({ service, rateLimit }) {
  if (!service || typeof service.listPublished !== "function" ||
      typeof service.getPublishedBySlug !== "function" || typeof rateLimit !== "function") {
    throw new TypeError("Published-content service and public rate-limit adapter are required.");
  }

  return async function handlePublicCmsRequest(request) {
    let requestId = "unassigned";
    try {
      const supplied = request.headers.get("x-request-id");
      requestId = supplied ?? randomUUID();
      if (!REQUEST_ID.test(requestId)) return fail("CMS_INVALID_REQUEST", "Invalid request ID.", 400, "unassigned");
      if (request.method.toUpperCase() !== "GET") {
        return fail("CMS_METHOD_NOT_ALLOWED", "Only public GET requests are supported.", 405, requestId);
      }
      if (await rateLimit(request) !== true) return fail("CMS_RATE_LIMITED", "Too many public content requests.", 429, requestId);
      const url = new URL(request.url);
      const keys = [...url.searchParams.keys()];
      if (new Set(keys).size !== keys.length) return fail("CMS_INVALID_REQUEST", "Duplicate query parameters are not allowed.", 400, requestId);
      const allowed = new Set(["type", "locale", "slug", "search", "limit", "cursor"]);
      if (keys.some(key => !allowed.has(key))) return fail("CMS_INVALID_REQUEST", "Unsupported public content query parameter.", 400, requestId);
      const type = url.searchParams.get("type");
      const locale = url.searchParams.get("locale");
      const slug = url.searchParams.get("slug");
      if (!locale || !LOCALES.has(locale) || (type && !CONTENT_TYPES.has(type))) {
        return fail("CMS_INVALID_REQUEST", "A supported locale and content type are required.", 400, requestId);
      }
      if (slug !== null) {
        if (!type || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120 ||
            keys.some(key => !["type", "locale", "slug"].includes(key))) {
          return fail("CMS_INVALID_REQUEST", "A valid type, slug and locale are required for detail reads.", 400, requestId);
        }
        const document = await service.getPublishedBySlug(type, slug, locale);
        if (!document) return fail("CMS_NOT_FOUND", "Published content was not found.", 404, requestId);
        const data = publicFields(document, locale, true);
        if (!data) return fail("CMS_NOT_FOUND", "Published content was not found.", 404, requestId);
        return response({ data }, 200, requestId);
      }
      const search = url.searchParams.get("search") ?? undefined;
      if (search !== undefined && search.length > 100) return fail("CMS_INVALID_REQUEST", "Search text is too long.", 400, requestId);
      const rawLimit = url.searchParams.get("limit");
      const limit = rawLimit === null ? 20 : Number(rawLimit);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT || (rawLimit !== null && !/^[1-9]\d*$/.test(rawLimit))) {
        return fail("CMS_INVALID_REQUEST", "Page size is outside the allowed range.", 400, requestId);
      }
      const cursor = url.searchParams.get("cursor") ?? undefined;
      if (cursor !== undefined && !/^(0|[1-9]\d{0,8})$/.test(cursor)) return fail("CMS_INVALID_REQUEST", "Invalid pagination cursor.", 400, requestId);
      const page = await service.listPublished({ type: type ?? undefined, locale, search, limit, cursor });
      const items = page.items.map(document => publicFields(document, locale, false)).filter(Boolean);
      return response({ data: { items, total: page.total, nextCursor: page.nextCursor } }, 200, requestId);
    } catch (error) {
      if (error?.code === "CMS_INVALID_REQUEST") return fail(error.code, error.message, 400, requestId);
      return fail("CMS_INTERNAL_ERROR", "Public content could not be loaded.", 500, requestId);
    }
  };
}
