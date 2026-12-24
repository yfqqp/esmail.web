import test from "node:test";
import assert from "node:assert/strict";
import { AiGenerationApiClient, AiGenerationApiError } from "../lib/ai/ai-generation-api-client.mjs";

function response(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}
test("AI client sends same-origin authenticated request with CSRF and request ID", async () => {
  let call;
  const client = new AiGenerationApiClient({
    fetchImpl: async (url, init) => { call = { url, init }; return response(200, { data: { text: "Draft", provider: "openai", model: "model-x", usedFallback: false } }, { "x-request-id": "server-req-0001" }); },
    getCsrfToken: () => "csrf-token-value", requestIdFactory: () => "client-req-0001"
  });
  const result = await client.generate({ locale: "ar", task: "draft-content", input: "Source text" });
  assert.equal(call.url, "/api/ai/generate");
  assert.equal(call.init.method, "POST");
  assert.equal(call.init.credentials, "same-origin");
  assert.equal(call.init.cache, "no-store");
  assert.equal(call.init.headers["x-csrf-token"], "csrf-token-value");
  assert.equal(call.init.headers["x-request-id"], "client-req-0001");
  assert.deepEqual(JSON.parse(call.init.body), { locale: "ar", task: "draft-content", input: "Source text" });
  assert.equal(result.requestId, "server-req-0001");
  assert.equal(result.provider, "openai");
});
test("AI client fails closed when CSRF is absent and validates payload bounds", async () => {
  const client = new AiGenerationApiClient({ fetchImpl: async () => { throw new Error("must not fetch"); }, getCsrfToken: () => null });
  await assert.rejects(client.generate({ locale: "en", task: "translate", input: "Hello" }), error => error instanceof AiGenerationApiError && error.code === "AI_CSRF_TOKEN_UNAVAILABLE");
  await assert.rejects(client.generate({ locale: "fr", task: "translate", input: "Hello" }), /supported locale/);
  await assert.rejects(client.generate({ locale: "en", task: "translate", input: "x".repeat(30001) }), /30,000/);
});
test("AI client preserves sanitized server errors and retry metadata", async () => {
  const client = new AiGenerationApiClient({
    fetchImpl: async () => response(429, { error: "AI_RATE_LIMITED", message: "Try later." }, { "retry-after": "17" }),
    getCsrfToken: () => "csrf-token-value"
  });
  await assert.rejects(client.generate({ locale: "ru", task: "summarize", input: "Text" }), error =>
    error instanceof AiGenerationApiError && error.status === 429 && error.code === "AI_RATE_LIMITED" && error.retryAfter === "17");
});


test("AI client accepts the exact server input ceiling and preserves fallback metadata", async () => {
  let sent;
  const client = new AiGenerationApiClient({
    fetchImpl: async (_url, init) => {
      sent = JSON.parse(init.body);
      return response(200, { data: { text: "Fallback result", provider: "anthropic", model: "model-b", usedFallback: true } });
    },
    getCsrfToken: () => "csrf-token-value",
    requestIdFactory: () => "client-req-0002"
  });
  const result = await client.generate({ locale: "en", task: "summarize", input: "x".repeat(30000) });
  assert.equal(sent.input.length, 30000);
  assert.equal(result.usedFallback, true);
  assert.equal(result.provider, "anthropic");
});


test("AI client aborts an in-flight request without reporting a service outage", async () => {
  const controller = new AbortController();
  const client = new AiGenerationApiClient({
    fetchImpl: async (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => {
        const error = new Error("cancelled");
        error.name = "AbortError";
        reject(error);
      }, { once: true });
    }),
    getCsrfToken: () => "csrf-token-value",
    requestIdFactory: () => "client-req-0003"
  });
  const pending = client.generate({ locale: "en", task: "draft-content", input: "Source text", signal: controller.signal });
  await Promise.resolve();
  controller.abort();
  await assert.rejects(pending, error => error.name === "AbortError");
});

test("AI client does not send a request if cancellation happens while acquiring CSRF", async () => {
  const controller = new AbortController();
  let resolveCsrf;
  let fetched = false;
  const client = new AiGenerationApiClient({
    fetchImpl: async () => { fetched = true; throw new Error("must not fetch"); },
    getCsrfToken: () => new Promise(resolve => { resolveCsrf = resolve; }),
    requestIdFactory: () => "client-req-0004"
  });
  const pending = client.generate({ locale: "ru", task: "summarize", input: "Text", signal: controller.signal });
  controller.abort();
  resolveCsrf("csrf-token-value");
  await assert.rejects(pending, error => error.name === "AbortError");
  assert.equal(fetched, false);
});
