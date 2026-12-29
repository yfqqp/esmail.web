const DEFAULT_ENDPOINT = "/api/cms";
const SAFE_REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;

export class CmsApiError extends Error {
  constructor({ status, code, message, details, requestId }) {
    super(message || "The CMS request failed.");
    this.name = "CmsApiError";
    this.status = status;
    this.code = code || "CMS_API_ERROR";
    this.details = details;
    this.requestId = requestId ?? null;
  }
}
function createRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (!globalThis.crypto?.getRandomValues) throw new Error("Secure random request IDs are unavailable.");
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
}
function assertId(id) {
  if (typeof id !== "string" || !id.trim() || id.length > 128) throw new TypeError("A valid CMS content ID is required.");
}
function assertVersion(version) {
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("A positive expected CMS version is required.");
}
export class CmsApiClient {
  #fetch;
  #getCsrfToken;
  #requestId;
  #endpoint;
  constructor({ fetchImpl = globalThis.fetch, getCsrfToken, requestIdFactory = createRequestId, endpoint = DEFAULT_ENDPOINT } = {}) {
    if (typeof fetchImpl !== "function" || typeof getCsrfToken !== "function" || typeof requestIdFactory !== "function") {
      throw new TypeError("CMS API client requires fetch, a CSRF token provider and a secure request ID factory.");
    }
    if (typeof endpoint !== "string" || !endpoint.startsWith("/") || endpoint.startsWith("//") || endpoint.includes("?") || endpoint.includes("#")) {
      throw new TypeError("CMS API endpoint must be a same-origin path.");
    }
    this.#fetch = fetchImpl.bind(globalThis);
    this.#getCsrfToken = getCsrfToken;
    this.#requestId = requestIdFactory;
    this.#endpoint = endpoint.replace(/\/$/, "");
  }
  async #send(path, { method = "GET", body, requestId, signal } = {}) {
    const id = requestId ?? this.#requestId();
    if (typeof id !== "string" || !SAFE_REQUEST_ID.test(id)) throw new TypeError("A safe CMS request ID is required.");
    const headers = { accept: "application/json", "x-request-id": id };
    const init = { method, headers, credentials: "same-origin", cache: "no-store", redirect: "error", signal };
    if (body !== undefined) {
      headers["content-type"] = "application/json";
      const token = await this.#getCsrfToken();
      if (typeof token !== "string" || !token.trim() || token.length > 2048) {
        throw new CmsApiError({ status: 0, code: "CMS_CSRF_TOKEN_UNAVAILABLE", message: "A valid CSRF token is required before changing content.", requestId: id });
      }
      headers["x-csrf-token"] = token;
      init.body = JSON.stringify(body);
    }
    const response = await this.#fetch(this.#endpoint + path, init);
    const responseId = response.headers?.get?.("x-request-id") ?? id;
    let payload;
    try { payload = await response.json(); }
    catch {
      throw new CmsApiError({ status: response.status, code: "CMS_INVALID_RESPONSE", message: "The CMS server returned an invalid response.", requestId: responseId });
    }
    if (!response.ok) {
      const error = payload?.error ?? {};
      throw new CmsApiError({
        status: response.status, code: error.code, message: error.message,
        details: error.issues ?? error, requestId: responseId
      });
    }
    if (!payload || !Object.hasOwn(payload, "data")) {
      throw new CmsApiError({ status: response.status, code: "CMS_INVALID_RESPONSE", message: "The CMS response is missing its data field.", requestId: responseId });
    }
    return payload.data;
  }
  list(filters = {}, options = {}) {
    const params = new URLSearchParams();
    for (const key of ["type", "status", "locale", "search", "limit", "cursor"]) {
      if (filters[key] !== undefined && filters[key] !== null && filters[key] !== "") params.set(key, String(filters[key]));
    }
    const query = params.toString();
    return this.#send(query ? "?" + query : "", options);
  }
  get(id, options = {}) { assertId(id); return this.#send("?mode=document&id=" + encodeURIComponent(id), options); }
  versions(id, limit = 20, options = {}) {
    assertId(id);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new TypeError("Version limit must be between 1 and 50.");
    return this.#send("?mode=versions&id=" + encodeURIComponent(id) + "&limit=" + limit, options);
  }
  audit(id, limit = 50, options = {}) {
    assertId(id);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new TypeError("Audit limit must be between 1 and 100.");
    return this.#send("?mode=audit&id=" + encodeURIComponent(id) + "&limit=" + limit, options);
  }
  createDraft(document, options = {}) { return this.#send("", { ...options, method: "POST", body: { document } }); }
  importDrafts(documents, options = {}) { return this.#send("?mode=import", { ...options, method: "POST", body: { documents } }); }
  saveDraft(id, patch, expectedVersion, options = {}) {
    assertId(id); assertVersion(expectedVersion);
    return this.#send("", { ...options, method: "PATCH", body: { id, patch, expectedVersion } });
  }
  #action(mode, id, expectedVersion, options = {}) {
    assertId(id); assertVersion(expectedVersion);
    return this.#send("?mode=" + mode, { ...options, method: "POST", body: { id, expectedVersion } });
  }
  submitForReview(id, version, options) { return this.#action("submit-review", id, version, options); }
  withdrawFromReview(id, version, options) { return this.#action("withdraw-review", id, version, options); }
  publish(id, version, options) { return this.#action("publish", id, version, options); }
  archive(id, version, options) { return this.#action("archive", id, version, options); }
  restoreArchived(id, version, options) { return this.#action("restore-archived", id, version, options); }
  reorder(type, ids, options = {}) {
    if (!["project", "article"].includes(type) || !Array.isArray(ids) || ids.length < 1 || ids.length > 500 ||
        ids.some(id => typeof id !== "string" || !id.trim() || id.length > 128) || new Set(ids).size !== ids.length) {
      throw new TypeError("CMS reorder requires a supported collection and 1 to 500 unique content IDs.");
    }
    return this.#send("?mode=reorder", { ...options, method: "POST", body: { type, ids } });
  }
  restoreVersion(id, sourceVersion, expectedVersion, options = {}) {
    assertId(id); assertVersion(sourceVersion); assertVersion(expectedVersion);
    return this.#send("?mode=restore-version", {
      ...options, method: "POST", body: { id, sourceVersion, expectedVersion }
    });
  }
}
