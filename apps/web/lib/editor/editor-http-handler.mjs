import { randomUUID } from "node:crypto";
import { validatePageDocument, serializePageDocument } from "./page-document.mjs";

const SAFE_REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;
const EDITOR_ROLES = new Set(["owner", "admin", "editor", "translator", "viewer"]);
const SAFE_PAGE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,127}$/;
const SAFE_CURSOR = /^(0|[1-9]\d{0,8})$/;
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function response(payload, status, requestId, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "pragma": "no-cache",
      "vary": "Origin",
      "x-content-type-options": "nosniff",
      "x-request-id": requestId,
      ...extraHeaders
    }
  });
}

function fail(message, code = "EDITOR_INVALID_REQUEST", extra = {}) {
  return Object.assign(new Error(message), { code, ...extra });
}

async function readJson(request) {
  const contentType = (request.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") throw fail("JSON content type required.");
  const reader = request.body?.getReader();
  if (!reader) throw fail("JSON body required.");

  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1_000_000) {
        await reader.cancel();
        throw fail("Page exceeds 1 MB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw fail("Invalid JSON.");
  }
}

function validateDocument(document) {
  const issues = validatePageDocument(document);
  if (issues.length) throw fail("Invalid visual page document.", "EDITOR_VALIDATION_FAILED", { issues });
  try { serializePageDocument(document); }
  catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw fail("Page document exceeds the supported export size.", "EDITOR_VALIDATION_FAILED", { issues: [{ path: "", code: "document_too_large", message: "Page document must not exceed 1 MB when serialized." }] });
  }
  if (document.status !== "draft") throw fail("Only draft pages can be saved.", "EDITOR_STATUS_FORBIDDEN");
}

function errorResponse(error, requestId) {
  const code = error?.code ?? "EDITOR_INTERNAL_ERROR";
  const status = ({
    EDITOR_INVALID_REQUEST: 400,
    EDITOR_VALIDATION_FAILED: 422,
    EDITOR_STATUS_FORBIDDEN: 403,
    EDITOR_DUPLICATE_PAGE: 409,
    EDITOR_IDEMPOTENCY_CONFLICT: 409,
    EDITOR_VERSION_CONFLICT: 409,
    EDITOR_NOT_FOUND: 404,
    EDITOR_FORBIDDEN: 403,
    EDITOR_RATE_LIMITED: 429
  })[code] ?? 500;
  return response({
    error: {
      code,
      message: status >= 500 ? "Editor request failed." : error.message,
      ...(Array.isArray(error?.issues) ? { issues: error.issues } : {}),
      ...(Number.isSafeInteger(error?.actualVersion) ? { actualVersion: error.actualVersion } : {})
    }
  }, status, requestId, code === "EDITOR_RATE_LIMITED" ? { "retry-after": "30" } : {});
}

function queryValue(url, key, fallback = null) {
  const values = url.searchParams.getAll(key);
  if (values.length > 1) throw fail("Duplicate query parameter: " + key + ".");
  return values.length === 0 ? fallback : values[0];
}

function assertQueryKeys(url, allowed) {
  for (const key of url.searchParams.keys()) {
    if (!allowed.includes(key)) throw fail("Unsupported query parameter.");
  }
}

function validatePrincipal(principal) {
  if (principal?.authenticated !== true || typeof principal.id !== "string" || !principal.id.trim() || principal.id.length > 256 ||
      !Array.isArray(principal.roles) || principal.roles.length === 0 ||
      principal.roles.some(role => typeof role !== "string" || !EDITOR_ROLES.has(role)) ||
      !["aal1", "aal2"].includes(principal.assuranceLevel)) {
    throw fail("Authenticated session required.", "EDITOR_FORBIDDEN");
  }
}

export function createEditorHttpHandler({ repository, security }) {
  if (!repository || !["list", "getById", "create", "update"].every(key => typeof repository[key] === "function") ||
      !security || !["withPrincipal", "verifyRequest", "rateLimit"].every(key => typeof security[key] === "function") ||
      typeof security.authorizer?.resolvePrincipal !== "function") {
    throw new TypeError("Repository and trusted security adapters required.");
  }

  return async function handleEditorRequest(request) {
    const suppliedId = request.headers.get("x-request-id") ?? "";
    const requestId = SAFE_REQUEST_ID.test(suppliedId) ? suppliedId : randomUUID();

    const run = async () => {
      try {
        if (await security.verifyRequest(request) !== true) {
          return response({ error: { code: "EDITOR_FORBIDDEN", message: "Request verification failed." } }, 403, requestId);
        }
        if (await security.rateLimit(request) !== true) {
          return response({ error: { code: "EDITOR_RATE_LIMITED", message: "Too many requests." } }, 429, requestId, { "retry-after": "30" });
        }

        const principal = await security.authorizer.resolvePrincipal({ request });
        validatePrincipal(principal);

        const url = new URL(request.url);
        const method = request.method.toUpperCase();

        if (method === "GET") {
          if (!principal.roles.some(role => ["owner", "admin", "editor", "translator", "viewer"].includes(role))) {
            throw fail("Editor access required.", "EDITOR_FORBIDDEN");
          }

          const id = queryValue(url, "id");
          if (id !== null) {
            assertQueryKeys(url, ["id"]);
            if (!SAFE_PAGE_ID.test(id)) throw fail("Invalid page ID.");
            const document = await repository.getById(id);
            return document
              ? response({ data: document }, 200, requestId)
              : response({ error: { code: "EDITOR_NOT_FOUND", message: "Page not found." } }, 404, requestId);
          }

          assertQueryKeys(url, ["limit", "cursor", "search"]);
          const rawLimit = queryValue(url, "limit", "50");
          const cursor = queryValue(url, "cursor", "0");
          const search = queryValue(url, "search", "");
          if (!/^(?:[1-9]\d{0,2})$/.test(rawLimit) || Number(rawLimit) > 100 ||
              !SAFE_CURSOR.test(cursor) || search.length > 100) {
            throw fail("Invalid editor list query.");
          }
          return response({ data: await repository.list({ limit: Number(rawLimit), cursor, search }) }, 200, requestId);
        }

        if (method !== "POST" && method !== "PUT") {
          return response({ error: { code: "EDITOR_METHOD_NOT_ALLOWED", message: "Method not allowed." } }, 405, requestId, { allow: "GET, POST, PUT" });
        }

        if (!principal.roles.some(role => ["owner", "admin", "editor"].includes(role)) || principal.assuranceLevel !== "aal2") {
          throw fail("Writes require editor role and AAL2.", "EDITOR_FORBIDDEN");
        }
        if (url.search) throw fail("Mutation query unsupported.");

        const body = await readJson(request);
        if (!body || typeof body !== "object" || Array.isArray(body)) throw fail("JSON object required.");
        const context = { actorId: principal.id, requestId };

        if (method === "POST") {
          if (Object.keys(body).some(key => key !== "document") || !body.document) throw fail("Only document accepted.");
          validateDocument(body.document);
          return response({ data: await repository.create(body.document, context) }, 201, requestId);
        }

        if (Object.keys(body).some(key => !["id", "document", "expectedVersion"].includes(key)) ||
            typeof body.id !== "string" || !SAFE_PAGE_ID.test(body.id) || !body.document ||
            !Number.isSafeInteger(body.expectedVersion) || body.expectedVersion < 1) {
          throw fail("id, document and positive expectedVersion required.");
        }
        validateDocument(body.document);
        if (body.document.id !== body.id) throw fail("Document ID must match route ID.");
        return response({ data: await repository.update(body.id, body.document, body.expectedVersion, context) }, 200, requestId);
      } catch (error) {
        return errorResponse(error, requestId);
      }
    };

    try {
      return await security.withPrincipal(request, run);
    } catch {
      return response({ error: { code: "EDITOR_REQUEST_CONTEXT_FAILED", message: "Editor context unavailable." } }, 500, requestId);
    }
  };
}
