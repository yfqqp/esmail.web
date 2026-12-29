const endpoint = "/api/editor";
const SAFE_REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;
const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,63}$/;
const SAFE_CURSOR = /^(0|[1-9]\d{0,8})$/;
function createRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (!globalThis.crypto?.getRandomValues) throw new Error("Secure random request IDs are unavailable.");
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
}
export class EditorApiError extends Error {
  constructor(message, { status, code, actualVersion, requestId } = {}) {
    super(message); this.name = "EditorApiError"; this.status = status; this.code = code;
    this.actualVersion = actualVersion; this.requestId = requestId ?? null;
  }
}
function assertId(id) { if (typeof id !== "string" || !SAFE_ID.test(id)) throw new TypeError("A valid editor page ID is required."); }
function assertDocumentInput(document) {
  if (!document || typeof document !== "object" || Array.isArray(document) ||
      typeof document.id !== "string" || !SAFE_ID.test(document.id) ||
      typeof document.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(document.slug) || document.slug.length > 60 ||
      !Number.isSafeInteger(document.version) || document.version < 1 || !Array.isArray(document.nodes)) {
    throw new TypeError("A valid versioned visual page document is required.");
  }
}
function assertPage(page, expectedId) {
  if (!page || typeof page !== "object" || Array.isArray(page) ||
      typeof page.id !== "string" || !SAFE_ID.test(page.id) ||
      typeof page.slug !== "string" || page.slug.length > 60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(page.slug) ||
      page.status !== "draft" || !Number.isSafeInteger(page.version) || page.version < 1 ||
      !Array.isArray(page.nodes) || typeof page.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(page.updatedAt)) || typeof page.updatedBy !== "string") {
    throw new EditorApiError("Editor returned a malformed page document.", { code: "EDITOR_INVALID_RESPONSE" });
  }
  if (expectedId && page.id !== expectedId) throw new EditorApiError("Editor returned a different page than requested.", { code: "EDITOR_RESPONSE_MISMATCH" });
  return page;
}
function assertList(result, cursor) {
  if (!result || typeof result !== "object" || Array.isArray(result) ||
      !Array.isArray(result.items) || !Number.isSafeInteger(result.total) || result.total < result.items.length ||
      !(result.nextCursor === null || (typeof result.nextCursor === "string" && SAFE_CURSOR.test(result.nextCursor))) ||
      (result.nextCursor !== null && result.nextCursor === cursor)) {
    throw new EditorApiError("Editor returned a malformed page list.", { code: "EDITOR_INVALID_RESPONSE" });
  }
  const ids = new Set();
  const slugs = new Set();
  result.items.forEach((item) => {
    assertPage(item);
    if (ids.has(item.id) || slugs.has(item.slug)) throw new EditorApiError("Editor returned duplicate page identities.", { code: "EDITOR_INVALID_RESPONSE" });
    ids.add(item.id); slugs.add(item.slug);
  });
  return result;
}
async function call(path, { method = "GET", body, signal } = {}) {
  const id = createRequestId();
  if (!SAFE_REQUEST_ID.test(id)) throw new Error("A secure editor request ID is required.");
  const headers = { accept: "application/json", "x-request-id": id };
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(endpoint + path, { method, headers, credentials: "same-origin", cache: "no-store", redirect: "error", signal, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const responseId = response.headers?.get?.("x-request-id") ?? id;
  let payload;
  try { payload = await response.json(); }
  catch { throw new EditorApiError("Editor returned an invalid response.", { status: response.status, code: "EDITOR_INVALID_RESPONSE", requestId: responseId }); }
  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new EditorApiError(error.message ?? "Editor request failed (" + response.status + ").", {
      status: response.status, code: error.code ?? "EDITOR_HTTP_ERROR", actualVersion: error.actualVersion, requestId: responseId
    });
  }
  if (!payload || !Object.hasOwn(payload, "data")) throw new EditorApiError("Editor response is missing its data field.", { status: response.status, code: "EDITOR_INVALID_RESPONSE", requestId: responseId });
  return payload.data;
}
const encode = (value) => encodeURIComponent(value);
const remotePages = new Map();
const saveQueues = new Map();
function remember(page) {
  assertPage(page);
  const previous = remotePages.get(page.slug);
  if (!previous || previous.id !== page.id || page.version >= previous.version) remotePages.set(page.slug, { id: page.id, version: page.version });
  return page;
}
function enqueueSave(slug, task) {
  const key = String(slug || "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key.length > 60) return Promise.reject(new TypeError("A valid editor page slug is required for serialized saves."));
  const previous = saveQueues.get(key) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(task);
  const settled = current.then(() => undefined, () => undefined);
  saveQueues.set(key, settled);
  void settled.then(() => { if (saveQueues.get(key) === settled) saveQueues.delete(key); });
  return current;
}
function assertVersionAdvance(page, expectedVersion, expectedId) {
  const validated = assertPage(page, expectedId);
  if (validated.version !== expectedVersion + 1) {
    throw new EditorApiError("Editor did not advance the page version exactly once.", {
      code: "EDITOR_INVALID_RESPONSE"
    });
  }
  return validated;
}
async function persistPage(document, signal) {
  assertDocumentInput(document);
  const known = remotePages.get(document.slug);
  if (known && known.id !== document.id) throw new EditorApiError("This page slug is already associated with a different page ID.", { code: "EDITOR_PAGE_ID_CONFLICT" });
  const expectedVersion = known?.version ?? 0;
  const saved = known
    ? await call("", { method: "PUT", body: { id: document.id, document, expectedVersion }, signal })
    : await call("", { method: "POST", body: { document }, signal });
  return remember(assertVersionAdvance(saved, expectedVersion, document.id));
}
export const editorApi = Object.freeze({
  list: async ({ limit = 50, cursor = "0", search = "", signal } = {}) => {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new TypeError("Editor list limit must be between 1 and 100.");
    if (typeof cursor !== "string" || !SAFE_CURSOR.test(cursor)) throw new TypeError("Editor cursor is invalid.");
    if (typeof search !== "string" || search.length > 100) throw new TypeError("Editor search must be at most 100 characters.");
    const result = assertList(await call("?limit=" + limit + "&cursor=" + encode(cursor) + "&search=" + encode(search), { signal }), cursor);
    result.items.forEach(remember);
    return result;
  },
  get: async (id, { signal } = {}) => { assertId(id); return remember(assertPage(await call("?id=" + encode(id), { signal }), id)); },
  create: (document, { signal } = {}) => enqueueSave(document?.slug, () => persistPage(document, signal)),
  update: (id, document, expectedVersion, { signal } = {}) => {
    const knownAtRequest = remotePages.get(document?.slug);
    return enqueueSave(document?.slug, async () => {
    assertId(id); assertDocumentInput(document);
    if (document.id !== id) throw new TypeError("Editor page ID must match the document ID.");
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) throw new TypeError("A positive expected page version is required.");
    if (knownAtRequest && knownAtRequest.id === id && knownAtRequest.version > expectedVersion) {
      throw new EditorApiError("This page changed after the current edit was loaded. Reload it before saving.", {
        status: 409, code: "EDITOR_VERSION_CONFLICT", actualVersion: knownAtRequest.version
      });
    }
    const known = remotePages.get(document.slug);
    if (known && known.id !== id) throw new EditorApiError("This page slug is already associated with a different page ID.", { code: "EDITOR_PAGE_ID_CONFLICT" });
    const writeExpectedVersion = known?.version ?? expectedVersion;
    const saved = await call("", { method: "PUT", body: { id, document, expectedVersion: writeExpectedVersion }, signal });
    return remember(assertVersionAdvance(saved, writeExpectedVersion, id));
    });
  }
});
