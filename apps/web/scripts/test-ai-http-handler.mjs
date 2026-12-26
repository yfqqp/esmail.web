import assert from "node:assert/strict";
import test from "node:test";
import { createAiHttpHandler } from "../lib/ai/ai-http-handler.mjs";

const validBody = { locale: "ar", task: "draft-content", input: "اكتب وصفاً" };
function request(body = validBody, headers = {}) {
  return new Request("https://example.test/api/ai/generate", {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": "request-123456", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}
function handler({ verify = async () => true, generate = async () => ({
  text: "مسودة", provider: "openai", model: "test-model", usedFallback: false
}) } = {}) {
  const calls = [];
  const service = { async generate(...args) { calls.push(args); return generate(...args); } };
  return { route: createAiHttpHandler({ service, verifyRequest: verify }), calls };
}

test("requires a trusted request verifier and bounded body size", () => {
  assert.throws(() => createAiHttpHandler({ service: { generate() {} } }), /verifier/);
  assert.throws(() => createAiHttpHandler({ service: { generate() {} }, verifyRequest() {}, maxBodyBytes: 100000 }), /limit/);
});

test("accepts authenticated JSON and returns only the generation result", async () => {
  const h = handler();
  const response = await h.route.POST(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal(response.headers.get("x-request-id"), "request-123456");
  assert.deepEqual(await response.json(), { data: {
    text: "مسودة", provider: "openai", model: "test-model", usedFallback: false
  } });
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0][1].allowFallback, false);
  assert.equal(h.calls[0][1].httpRequest.method, "POST");
});

test("rejects unverified requests before reading or generating content", async () => {
  const h = handler({ verify: async () => false });
  const response = await h.route.POST(request());
  assert.equal(response.status, 403);
  assert.equal(h.calls.length, 0);
});

test("rejects wrong methods and media types", async () => {
  const h = handler();
  const get = await h.route.handle(new Request("https://example.test/api/ai", { method: "GET" }));
  assert.equal(get.status, 405);
  assert.equal(get.headers.get("allow"), "POST");
  const wrongType = await h.route.POST(request(validBody, { "content-type": "text/plain" }));
  assert.equal(wrongType.status, 415);
  const jsonp = await h.route.POST(request(validBody, { "content-type": "application/jsonp" }));
  assert.equal(jsonp.status, 415);
  const parameterizedJson = await h.route.POST(request(validBody, { "content-type": "application/json; charset=utf-8" }));
  assert.equal(parameterizedJson.status, 200);
  assert.equal(h.calls.length, 1);
});

test("rejects malformed, non-object and oversized request bodies", async () => {
  const h = handler();
  assert.equal((await h.route.POST(request("{"))).status, 400);
  assert.equal((await h.route.POST(request("[]"))).status, 400);
  const huge = "x".repeat(70 * 1024);
  assert.equal((await h.route.POST(request(huge))).status, 413);
  assert.equal(h.calls.length, 0);
});

test("maps service failures to sanitized HTTP errors", async () => {
  const h = handler({ generate: async () => { const error = new Error("database password leaked"); error.code = "AI_AUDIT_FAILED"; throw error; } });
  const response = await h.route.POST(request());
  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.error, "AI_AUDIT_FAILED");
  assert.equal(JSON.stringify(payload).includes("password"), false);
});

test("does not return provider internals or fallback controls from request input", async () => {
  const h = handler();
  const response = await h.route.POST(request({ ...validBody, allowFallback: true }));
  assert.equal(response.status, 200);
  assert.equal(h.calls[0][1].allowFallback, false);
});
