const endpoint = "/api/editor";
const requestId = () => { if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID(); throw new Error("Secure request IDs are unavailable in this browser."); };
export class EditorApiError extends Error {
  constructor(message, { status, code, actualVersion } = {}) { super(message); this.name = "EditorApiError"; this.status = status; this.code = code; this.actualVersion = actualVersion; }
}
async function call(path, { method = "GET", body, signal } = {}) {
  const headers = { accept: "application/json", "x-request-id": requestId() };
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(endpoint + path, { method, headers, credentials: "same-origin", cache: "no-store", signal, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  let payload; try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok) { const error = payload?.error ?? {}; throw new EditorApiError(error.message ?? "Editor request failed (" + response.status + ").", { status: response.status, code: error.code ?? "EDITOR_HTTP_ERROR", actualVersion: error.actualVersion }); }
  if (!payload || !Object.hasOwn(payload, "data")) throw new EditorApiError("Editor returned an invalid response.", { status: response.status, code: "EDITOR_INVALID_RESPONSE" });
  return payload.data;
}
const encode = (value) => encodeURIComponent(value);
const remotePages = new Map();
const saveQueues = new Map();

function remember(page) {
  if (!page || typeof page.slug !== "string" || typeof page.id !== "string" || !Number.isSafeInteger(page.version) || page.version < 1) return page;
  const previous = remotePages.get(page.slug);
  if (!previous || page.version >= previous.version) remotePages.set(page.slug, { id: page.id, version: page.version });
  return page;
}

function enqueueSave(slug, task) {
  const key = String(slug || "");
  if (!key) return Promise.reject(new TypeError("An editor page slug is required for serialized saves."));
  const previous = saveQueues.get(key) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(task);
  const settled = current.then(() => undefined, () => undefined);
  saveQueues.set(key, settled);
  void settled.then(() => { if (saveQueues.get(key) === settled) saveQueues.delete(key); });
  return current;
}

async function persistPage(document, signal) {
  const known = remotePages.get(document.slug);
  const saved = known
    ? await call("", { method: "PUT", body: { id: known.id, document, expectedVersion: known.version }, signal })
    : await call("", { method: "POST", body: { document }, signal });
  return remember(saved);
}

export const editorApi = Object.freeze({
  list: async ({ limit = 50, cursor = "0", search = "", signal } = {}) => {
    const result = await call("?limit=" + limit + "&cursor=" + encode(cursor) + "&search=" + encode(search), { signal });
    if (Array.isArray(result?.items)) result.items.forEach(remember);
    return result;
  },
  get: async (id, { signal } = {}) => remember(await call("?id=" + encode(id), { signal })),
  create: (document, { signal } = {}) => enqueueSave(document?.slug, () => persistPage(document, signal)),
  update: (id, document, expectedVersion, { signal } = {}) => enqueueSave(document?.slug, async () => {
    const known = remotePages.get(document.slug);
    const saved = await call("", { method: "PUT", body: { id: known?.id ?? id, document, expectedVersion: known?.version ?? expectedVersion }, signal });
    return remember(saved);
  })
});
