const DEFAULT_ENDPOINT = "/api/ai/generate";
const SAFE_REQUEST_ID = /^[a-zA-Z0-9._:-]{8,128}$/;
const TASKS = new Set(["draft-content", "translate", "summarize", "seo-metadata"]);
const LOCALES = new Set(["ar", "en", "ru"]);
const MAX_INPUT_CHARACTERS = 30000;

export class AiGenerationApiError extends Error {
  constructor({ status = 0, code = "AI_API_ERROR", message, requestId = null, retryAfter = null } = {}) {
    super(message || "AI generation failed.");
    this.name = "AiGenerationApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
  }
}
function throwIfAborted(signal) {
  if (!signal?.aborted) return;
  if (signal.reason instanceof Error) throw signal.reason;
  const error = new Error(typeof signal.reason === "string" ? signal.reason : "The operation was aborted.");
  error.name = "AbortError";
  throw error;
}
function createRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (!globalThis.crypto?.getRandomValues) throw new Error("Secure random request IDs are unavailable.");
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
}
export class AiGenerationApiClient {
  #fetch; #getCsrfToken; #requestId; #endpoint;
  constructor({ fetchImpl = globalThis.fetch, getCsrfToken, requestIdFactory = createRequestId, endpoint = DEFAULT_ENDPOINT } = {}) {
    if (typeof fetchImpl !== "function" || typeof getCsrfToken !== "function" || typeof requestIdFactory !== "function") {
      throw new TypeError("AI API client requires fetch, a CSRF token provider and a secure request ID factory.");
    }
    if (typeof endpoint !== "string" || !endpoint.startsWith("/") || endpoint.startsWith("//") || endpoint.includes("?") || endpoint.includes("#") || endpoint.includes(String.fromCharCode(92))) {
      throw new TypeError("AI endpoint must be a same-origin path.");
    }
    this.#fetch = fetchImpl.bind(globalThis);
    this.#getCsrfToken = getCsrfToken;
    this.#requestId = requestIdFactory;
    this.#endpoint = endpoint.replace(/\/$/, "");
  }
  async generate({ locale, task, input, maxOutputTokens, signal } = {}) {
    throwIfAborted(signal);
    if (!LOCALES.has(locale) || !TASKS.has(task) || typeof input !== "string" || !input.trim() || input.length > MAX_INPUT_CHARACTERS) {
      throw new TypeError("A supported locale, task and non-empty input of at most 30,000 characters are required.");
    }
    if (maxOutputTokens !== undefined && (!Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 64 || maxOutputTokens > 8192)) {
      throw new TypeError("AI output token limit must be between 64 and 8192.");
    }
    const requestId = this.#requestId();
    if (typeof requestId !== "string" || !SAFE_REQUEST_ID.test(requestId)) throw new TypeError("A safe AI request ID is required.");
    const csrf = await this.#getCsrfToken();
    throwIfAborted(signal);
    if (typeof csrf !== "string" || !csrf.trim() || csrf.length > 2048) {
      throw new AiGenerationApiError({ code: "AI_CSRF_TOKEN_UNAVAILABLE", message: "A valid CSRF token is required before generating content.", requestId });
    }
    let response;
    try {
      response = await this.#fetch(this.#endpoint, {
        method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error",
        headers: { accept: "application/json", "content-type": "application/json", "x-request-id": requestId, "x-csrf-token": csrf },
        body: JSON.stringify({ locale, task, input, ...(maxOutputTokens === undefined ? {} : { maxOutputTokens }) }),
        ...(signal ? { signal } : {})
      });
    } catch (error) {
      if (signal?.aborted || (error && typeof error === "object" && error.name === "AbortError")) throw error;
      throw new AiGenerationApiError({ code: "AI_API_UNAVAILABLE", message: "The AI service could not be reached.", requestId });
    }
    const responseId = response.headers?.get?.("x-request-id") ?? requestId;
    let payload;
    try { payload = await response.json(); }
    catch (error) {
      if (signal?.aborted || (error && typeof error === "object" && error.name === "AbortError")) throw error;
      throw new AiGenerationApiError({ status: response.status, code: "AI_INVALID_RESPONSE", message: "The AI server returned an invalid response.", requestId: responseId });
    }
    throwIfAborted(signal);
    if (!response.ok) {
      const error = payload?.error;
      throw new AiGenerationApiError({
        status: response.status,
        code: typeof error === "string" ? error : error?.code ?? "AI_API_ERROR",
        message: typeof payload?.message === "string" ? payload.message : typeof error?.message === "string" ? error.message : "AI generation failed.",
        requestId: responseId, retryAfter: response.headers?.get?.("retry-after") ?? null
      });
    }
    const data = payload?.data;
    if (!data || typeof data.text !== "string" || !data.text.trim() || typeof data.provider !== "string" || typeof data.model !== "string" || typeof data.usedFallback !== "boolean") {
      throw new AiGenerationApiError({ status: response.status, code: "AI_INVALID_RESPONSE", message: "The AI response is incomplete.", requestId: responseId });
    }
    return Object.freeze({ text: data.text, provider: data.provider, model: data.model, usedFallback: data.usedFallback, requestId: responseId });
  }
}
