import assert from "node:assert/strict";
import test from "node:test";
import { createHttpAiProviderAdapters, AiProviderHttpError } from "../lib/ai/http-provider-adapters.mjs";

const env = {
  OPENAI_API_KEY: "sk-" + "x".repeat(40),
  ANTHROPIC_API_KEY: "sk-ant-" + "y".repeat(40)
};

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, async json() { return payload; } };
}

test("creates server-only adapters without exposing keys in adapter metadata", () => {
  const adapters = createHttpAiProviderAdapters({ env, fetchImpl: async () => response({ output_text: "ok" }) });
  assert.deepEqual(Object.keys(adapters), ["openai", "anthropic"]);
  assert.equal(JSON.stringify(adapters).includes(env.OPENAI_API_KEY), false);
  assert.equal(JSON.stringify(adapters).includes(env.ANTHROPIC_API_KEY), false);
});

test("sends OpenAI Responses requests with fixed endpoint and server authorization", async () => {
  let captured;
  const adapters = createHttpAiProviderAdapters({
    env,
    fetchImpl: async (url, init) => {
      captured = { url, init };
      return response({ output_text: "Generated response" });
    }
  });
  const result = await adapters.openai.generate({ model: "model-a", system: "policy", user: "source", maxOutputTokens: 512, signal: new AbortController().signal });
  assert.equal(result.text, "Generated response");
  assert.equal(captured.url, "https://api.openai.com/v1/responses");
  assert.equal(captured.init.headers.Authorization, "Bearer " + env.OPENAI_API_KEY);
  assert.deepEqual(JSON.parse(captured.init.body), { model: "model-a", instructions: "policy", input: "source", max_output_tokens: 512 });
});

test("extracts message content from OpenAI Responses output items", async () => {
  const adapters = createHttpAiProviderAdapters({ env, fetchImpl: async () => response({ output: [{ type: "message", content: [{ type: "output_text", text: "Hello" }] }] }) });
  const result = await adapters.openai.generate({ model: "m", system: "s", user: "u", maxOutputTokens: 64, signal: new AbortController().signal });
  assert.equal(result.text, "Hello");
});

test("sends Anthropic Messages requests using its required headers and message shape", async () => {
  let captured;
  const adapters = createHttpAiProviderAdapters({
    env,
    fetchImpl: async (url, init) => {
      captured = { url, init };
      return response({ content: [{ type: "text", text: "Привет" }] });
    }
  });
  const result = await adapters.anthropic.generate({ model: "model-b", system: "policy", user: "source", maxOutputTokens: 256, signal: new AbortController().signal });
  assert.equal(result.text, "Привет");
  assert.equal(captured.url, "https://api.anthropic.com/v1/messages");
  assert.equal(captured.init.headers["x-api-key"], env.ANTHROPIC_API_KEY);
  assert.equal(captured.init.headers["anthropic-version"], "2023-06-01");
  assert.deepEqual(JSON.parse(captured.init.body), { model: "model-b", system: "policy", messages: [{ role: "user", content: "source" }], max_tokens: 256 });
});

test("does not expose provider response bodies or credentials on HTTP errors", async () => {
  const adapters = createHttpAiProviderAdapters({ env, fetchImpl: async () => response({ error: "sensitive details" }, 429) });
  await assert.rejects(() => adapters.openai.generate({ model: "m", system: "s", user: "u", maxOutputTokens: 64, signal: new AbortController().signal }), (error) => {
    assert.ok(error instanceof AiProviderHttpError);
    assert.equal(error.status, 429);
    assert.equal(error.message.includes(env.OPENAI_API_KEY), false);
    assert.equal(error.message.includes("sensitive details"), false);
    return true;
  });
});

test("does not create adapters for missing keys and rejects empty provider output", async () => {
  const missing = createHttpAiProviderAdapters({ env: {}, fetchImpl: async () => response({}) });
  assert.deepEqual(Object.keys(missing), []);
  const empty = createHttpAiProviderAdapters({ env, fetchImpl: async () => response({ output_text: "" }) });
  await assert.rejects(() => empty.openai.generate({ model: "m", system: "s", user: "u", maxOutputTokens: 64, signal: new AbortController().signal }), AiProviderHttpError);
});

test("validates provider model, prompt sizes, token budget and abort signal before network calls", async () => {
  let calls = 0;
  const adapters = createHttpAiProviderAdapters({ env, fetchImpl: async () => { calls += 1; return response({ output_text: "ok" }); } });
  const base = { model: "model-a", system: "policy", user: "source", maxOutputTokens: 512, signal: new AbortController().signal };
  for (const invalid of [
    { ...base, model: "model with spaces" },
    { ...base, model: "x".repeat(129) },
    { ...base, system: "" },
    { ...base, system: "x".repeat(30_001) },
    { ...base, user: "x".repeat(60_001) },
    { ...base, maxOutputTokens: 63 },
    { ...base, maxOutputTokens: 8193 },
    { ...base, signal: "not-an-abort-signal" }
  ]) {
    await assert.rejects(() => adapters.openai.generate(invalid), TypeError);
  }
  assert.equal(calls, 0);
});

test("rejects oversized and whitespace-only provider output", async () => {
  const whitespace = createHttpAiProviderAdapters({ env, fetchImpl: async () => response({ output_text: "   " }) });
  await assert.rejects(() => whitespace.openai.generate({ model: "m", system: "s", user: "u", maxOutputTokens: 64 }), AiProviderHttpError);
  const oversized = createHttpAiProviderAdapters({ env, fetchImpl: async () => response({ output_text: "x".repeat(100_001) }) });
  await assert.rejects(() => oversized.openai.generate({ model: "m", system: "s", user: "u", maxOutputTokens: 64 }), AiProviderHttpError);
});
