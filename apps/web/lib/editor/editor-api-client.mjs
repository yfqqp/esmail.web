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
export const editorApi = Object.freeze({
  list: ({ limit = 50, cursor = "0", search = "", signal } = {}) => call("?limit=" + limit + "&cursor=" + encode(cursor) + "&search=" + encode(search), { signal }),
  get: (id, { signal } = {}) => call("?id=" + encode(id), { signal }),
  create: (document, { signal } = {}) => call("", { method: "POST", body: { document }, signal }),
  update: (id, document, expectedVersion, { signal } = {}) => call("", { method: "PUT", body: { id, document, expectedVersion }, signal })
});
