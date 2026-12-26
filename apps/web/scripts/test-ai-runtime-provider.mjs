import test from "node:test";
import assert from "node:assert/strict";
import { configureAiRuntimeResolver, createConfiguredAiRouteAdapter, getAiRuntimeResolver } from "../lib/ai/ai-runtime-provider.mjs";

test("AI route fails closed before trusted runtime configuration", async () => {
  const route = createConfiguredAiRouteAdapter();
  const response = await route.POST(new Request("https://qamariya.test/api/ai/generate", { method: "POST" }));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal((await response.json()).error.code, "AI_RUNTIME_UNAVAILABLE");
});

test("AI route rejects unsupported methods and resolves request-scoped handlers", async () => {
  const route = createConfiguredAiRouteAdapter();
  const wrongMethod = await route.POST(new Request("https://qamariya.test/api/ai/generate", { method: "GET" }));
  assert.equal(wrongMethod.status, 405);
  const seen = [];
  const resolver = async request => ({ POST: async incoming => {
    seen.push(incoming);
    return new Response(JSON.stringify({ data: { ok: true } }), { headers: { "content-type": "application/json" } });
  } });
  configureAiRuntimeResolver(resolver);
  assert.equal(getAiRuntimeResolver(), resolver);
  const first = new Request("https://qamariya.test/api/ai/generate", { method: "POST" });
  const second = new Request("https://qamariya.test/api/ai/generate", { method: "POST" });
  assert.equal((await route.POST(first)).status, 200);
  assert.equal((await route.POST(second)).status, 200);
  assert.deepEqual(seen, [first, second]);
  assert.throws(() => configureAiRuntimeResolver(async () => null), /already been configured/);
});
