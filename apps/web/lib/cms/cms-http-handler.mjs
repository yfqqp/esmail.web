import { randomUUID } from "node:crypto";

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const CONTENT_TYPES = new Set(["page", "project", "experience", "achievement", "article"]);
const STATUSES = new Set(["draft", "review", "published", "archived"]);
const LOCALES = new Set(["ar", "en", "ru"]);
const REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;

function json(data, status, requestId) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "pragma": "no-cache",
      "x-content-type-options": "nosniff",
      "x-request-id": requestId,
      "vary": "Origin"
    }
  });
}

function errorResponse(error, requestId) {
  const code = error?.code;
  if (code === "CMS_VALIDATION_FAILED") return json({ error: { code, message: error.message, issues: error.issues } }, 422, requestId);
  if (code === "CMS_INVALID_REQUEST") return json({ error: { code, message: error.message } }, 400, requestId);
  if (code === "CMS_NOT_FOUND") return json({ error: { code, message: error.message } }, 404, requestId);
  if (code === "CMS_VERSION_CONFLICT" || code === "CMS_IDEMPOTENCY_CONFLICT") return json({ error: { code, message: error.message, ...(code === "CMS_VERSION_CONFLICT" ? { expectedVersion: error.expectedVersion, actualVersion: error.actualVersion } : {}) } }, 409, requestId);
  if (code === "CMS_PERMISSION_DENIED" || code === "CMS_AAL2_REQUIRED") return json({ error: { code, message: error.message } }, 403, requestId);
  return json({ error: { code: "CMS_INTERNAL_ERROR", message: "The CMS request could not be completed." } }, 500, requestId);
}

function requestIdFor(request) {
  const supplied = request.headers.get("x-request-id");
  if (supplied === null) return randomUUID();
  if (!REQUEST_ID.test(supplied)) throw Object.assign(new Error("Invalid request ID."), { code: "CMS_INVALID_REQUEST" });
  return supplied;
}

function contextFailureRequestId(request) {
  try {
    const supplied = request?.headers?.get("x-request-id");
    return supplied && REQUEST_ID.test(supplied) ? supplied : "unassigned";
  } catch {
    return "unassigned";
  }
}

async function readJson(request) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) {
    throw Object.assign(new Error("The request body cannot exceed 2 MB."), { code: "CMS_INVALID_REQUEST" });
  }
  const contentType = (request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw Object.assign(new Error("Content-Type must be application/json."), { code: "CMS_INVALID_REQUEST" });
  }
  const reader = request.body?.getReader();
  if (!reader) throw Object.assign(new Error("A JSON request body is required."), { code: "CMS_INVALID_REQUEST" });
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw Object.assign(new Error("The request body cannot exceed 2 MB."), { code: "CMS_INVALID_REQUEST" });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let raw;
  try { raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { throw Object.assign(new Error("The request body must contain valid UTF-8 JSON."), { code: "CMS_INVALID_REQUEST" }); }
  try { return JSON.parse(raw); }
  catch { throw Object.assign(new Error("The request body must contain valid JSON."), { code: "CMS_INVALID_REQUEST" }); }
}

function queryInteger(value, fallback, min, max, name) {
  if (value === null) return fallback;
  if (!/^(0|[1-9]\d*)$/.test(value)) throw Object.assign(new Error(name + " must be an integer."), { code: "CMS_INVALID_REQUEST" });
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) throw Object.assign(new Error(name + " is outside the allowed range."), { code: "CMS_INVALID_REQUEST" });
  return parsed;
}

/**
 * Create a fail-closed CMS HTTP boundary. withPrincipal must establish an
 * isolated request-scoped identity; verifyRequest must validate that scope;
 * rateLimit must enforce per-principal limits. No auth or persistence adapter
 * is silently selected by this module.
 */
export function createCmsHttpHandler({ service, verifyRequest, rateLimit, withPrincipal }) {
  if (!service || typeof service.list !== "function" || typeof service.createDraft !== "function" ||
      typeof service.importDrafts !== "function" || typeof service.saveDraft !== "function" ||
      typeof service.getById !== "function" || typeof service.listVersions !== "function" ||
      typeof service.getAuditTrail !== "function" || typeof service.submitForReview !== "function" ||
      typeof service.withdrawFromReview !== "function" || typeof service.publish !== "function" ||
      typeof service.archive !== "function" || typeof service.restoreArchived !== "function" ||
      typeof service.restoreVersion !== "function" ||
      typeof verifyRequest !== "function" || typeof rateLimit !== "function" ||
      typeof withPrincipal !== "function") {
    throw new TypeError("CMS service, request verification and rate-limit adapters are required.");
  }

  return async function handleCmsRequest(request) {
    const execute = async () => {
    let requestId = "unassigned";
    try {
      requestId = requestIdFor(request);
      if (await verifyRequest(request) !== true) return json({ error: { code: "CMS_REQUEST_FORBIDDEN", message: "The request could not be verified." } }, 403, requestId);
      if (await rateLimit(request) !== true) return json({ error: { code: "CMS_RATE_LIMITED", message: "Too many CMS requests. Try again later." } }, 429, requestId);

      const url = new URL(request.url);
      const queryKeys = [...url.searchParams.keys()];
      if (new Set(queryKeys).size !== queryKeys.length) {
        throw Object.assign(new Error("Duplicate query parameters are not allowed."), { code: "CMS_INVALID_REQUEST" });
      }
      const method = request.method.toUpperCase();
      if (method === "GET") {
        const mode = url.searchParams.get("mode");
        const id = url.searchParams.get("id");
        if (mode === "document") {
          for (const key of url.searchParams.keys()) {
            if (!["mode", "id"].includes(key)) throw Object.assign(new Error("Unsupported document query parameter."), { code: "CMS_INVALID_REQUEST" });
          }
          if (!id || id.length > 128) throw Object.assign(new Error("A valid content id is required."), { code: "CMS_INVALID_REQUEST" });
          return json({ data: await service.getById(id) }, 200, requestId);
        }
        if (mode === "versions" || mode === "audit") {
          for (const key of url.searchParams.keys()) {
            if (!["mode", "id", "limit"].includes(key)) throw Object.assign(new Error("Unsupported history query parameter."), { code: "CMS_INVALID_REQUEST" });
          }
          if (!id || id.length > 128) throw Object.assign(new Error("A valid content id is required."), { code: "CMS_INVALID_REQUEST" });
          const limit = queryInteger(url.searchParams.get("limit"), mode === "versions" ? 20 : 50, 1, mode === "versions" ? 50 : 100, "limit");
          const result = mode === "versions" ? await service.listVersions(id, limit) : await service.getAuditTrail(id, limit);
          return json({ data: result }, 200, requestId);
        }
        if (mode !== null) throw Object.assign(new Error("Unsupported CMS query mode."), { code: "CMS_INVALID_REQUEST" });
        const allowed = new Set(["type", "status", "locale", "search", "limit", "cursor"]);
        for (const key of url.searchParams.keys()) if (!allowed.has(key)) throw Object.assign(new Error("Unsupported CMS query parameter."), { code: "CMS_INVALID_REQUEST" });
        const type = url.searchParams.get("type") ?? undefined;
        const status = url.searchParams.get("status") ?? undefined;
        const locale = url.searchParams.get("locale") ?? undefined;
        if (type && !CONTENT_TYPES.has(type)) throw Object.assign(new Error("Unsupported content type."), { code: "CMS_INVALID_REQUEST" });
        if (status && !STATUSES.has(status)) throw Object.assign(new Error("Unsupported content status."), { code: "CMS_INVALID_REQUEST" });
        if (locale && !LOCALES.has(locale)) throw Object.assign(new Error("Unsupported locale."), { code: "CMS_INVALID_REQUEST" });
        const limit = queryInteger(url.searchParams.get("limit"), 20, 1, 100, "limit");
        const cursor = url.searchParams.get("cursor") ?? undefined;
        if (cursor !== undefined && !/^(0|[1-9]\d{0,8})$/.test(cursor)) throw Object.assign(new Error("Invalid pagination cursor."), { code: "CMS_INVALID_REQUEST" });
        const search = url.searchParams.get("search") ?? undefined;
        if (search !== undefined && search.length > 120) throw Object.assign(new Error("Search text is too long."), { code: "CMS_INVALID_REQUEST" });
        return json({ data: await service.list({ type, status, locale, search, limit, cursor }) }, 200, requestId);
      }

      if (method === "POST") {
        for (const key of url.searchParams.keys()) {
          if (key !== "mode") throw Object.assign(new Error("Unsupported CMS mutation query parameter."), { code: "CMS_INVALID_REQUEST" });
        }
        const body = await readJson(request);
        if (!body || typeof body !== "object" || Array.isArray(body)) throw Object.assign(new Error("A JSON object is required."), { code: "CMS_INVALID_REQUEST" });
        const mode = url.searchParams.get("mode");
        const actionMethods = {
          "submit-review": "submitForReview",
          "withdraw-review": "withdrawFromReview",
          publish: "publish",
          archive: "archive",
          "restore-archived": "restoreArchived"
        };
        if (mode === "reorder") {
          if (Object.keys(body).some(key => !["type", "ids"].includes(key)) ||
              !["project", "article"].includes(body.type) ||
              !Array.isArray(body.ids) || body.ids.length < 1 || body.ids.length > 500 ||
              body.ids.some(id => typeof id !== "string" || !id.trim() || id.length > 128) ||
              new Set(body.ids).size !== body.ids.length) {
            throw Object.assign(new Error("A content type and a unique ordered list of 1 to 500 IDs are required."), { code: "CMS_INVALID_REQUEST" });
          }
          if (typeof service.reorder !== "function") {
            throw Object.assign(new Error("CMS ordering is not available."), { code: "CMS_INTERNAL_ERROR" });
          }
          return json({ data: await service.reorder(body.type, body.ids, requestId) }, 200, requestId);
        }
        if (mode === "restore-version") {
          if (Object.keys(body).some(key => !["id", "sourceVersion", "expectedVersion"].includes(key)) ||
              typeof body.id !== "string" || !body.id.trim() ||
              !Number.isSafeInteger(body.sourceVersion) || body.sourceVersion < 1 ||
              !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1) {
            throw Object.assign(new Error("A valid id, sourceVersion and expectedVersion are required."), { code: "CMS_INVALID_REQUEST" });
          }
          return json({ data: await service.restoreVersion(body.id, body.sourceVersion, body.expectedVersion, requestId) }, 200, requestId);
        }
        if (mode && Object.hasOwn(actionMethods, mode)) {
          if (Object.keys(body).some(key => !["id", "expectedVersion"].includes(key)) ||
              typeof body.id !== "string" || !body.id.trim() ||
              !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1) {
            throw Object.assign(new Error("A valid id and expectedVersion are required."), { code: "CMS_INVALID_REQUEST" });
          }
          const result = await service[actionMethods[mode]](body.id, body.expectedVersion, requestId);
          return json({ data: result }, 200, requestId);
        }
        if (mode === "import") {
          if (Object.keys(body).some(key => key !== "documents")) throw Object.assign(new Error("Only documents is accepted for bulk import."), { code: "CMS_INVALID_REQUEST" });
          const imported = await service.importDrafts(body.documents, requestId);
          return json({ data: { imported: imported.length } }, 201, requestId);
        }
        if (mode !== null) throw Object.assign(new Error("Unsupported CMS write mode."), { code: "CMS_INVALID_REQUEST" });
        if (Object.keys(body).some(key => key !== "document")) throw Object.assign(new Error("Only document is accepted for content creation."), { code: "CMS_INVALID_REQUEST" });
        return json({ data: await service.createDraft(body.document, requestId) }, 201, requestId);
      }

      if (method === "PATCH") {
        if (url.search !== "") throw Object.assign(new Error("CMS draft updates do not accept query parameters."), { code: "CMS_INVALID_REQUEST" });
        const body = await readJson(request);
        if (!body || typeof body !== "object" || Array.isArray(body) ||
            Object.keys(body).some(key => !["id", "patch", "expectedVersion"].includes(key)) ||
            typeof body.id !== "string" || !body.id.trim() ||
            !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1) {
          throw Object.assign(new Error("A valid id, patch and expectedVersion are required."), { code: "CMS_INVALID_REQUEST" });
        }
        const result = await service.saveDraft(body.id, body.patch, body.expectedVersion, requestId);
        return json({ data: result }, 200, requestId);
      }

      return json({ error: { code: "CMS_METHOD_NOT_ALLOWED", message: "This CMS method is not supported." } }, 405, requestId);
    } catch (error) {
      if (error?.code !== "CMS_VALIDATION_FAILED" && error?.code !== "CMS_INVALID_REQUEST" &&
          error?.code !== "CMS_NOT_FOUND" && error?.code !== "CMS_VERSION_CONFLICT" &&
          error?.code !== "CMS_IDEMPOTENCY_CONFLICT" && error?.code !== "CMS_PERMISSION_DENIED" &&
          error?.code !== "CMS_AAL2_REQUIRED") {
        console.error("QAMARIYA_CMS_REQUEST_FAILED", {
          requestId,
          method: request.method,
          path: new URL(request.url).pathname,
          errorName: error instanceof Error ? error.name : "UnknownError",
          errorCode: typeof error?.code === "string" ? error.code : "UNCLASSIFIED",
          errorMessage: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        });
      }
      return errorResponse(error, requestId);
    }
    };
    try {
      return await withPrincipal(request, execute);
    } catch (error) {
      console.error("QAMARIYA_CMS_REQUEST_CONTEXT_FAILED", {
        requestId: contextFailureRequestId(request),
        method: request.method,
        path: new URL(request.url).pathname,
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorMessage: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined
      });
      // Session resolver failures are intentionally redacted at this boundary.
      return json({ error: { code: "CMS_REQUEST_CONTEXT_FAILED", message: "The CMS request context could not be established." } }, 500, contextFailureRequestId(request));
    }
  };
}
