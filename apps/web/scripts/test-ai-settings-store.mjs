import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readAiSettings, writeAiSettings, sanitizeAiSettings, getAiProviderSecrets } from "../lib/ai/ai-settings-store.mjs";

const originalFetch = globalThis.fetch;
const originalEnv = {
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
  QAMARIYA_AUTH_SECRET: process.env.QAMARIYA_AUTH_SECRET
};
let stored = null;

beforeEach(() => {
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  process.env.QAMARIYA_AUTH_SECRET = "test-only-secret-that-is-long-enough-for-aes-key-derivation";
  stored = null;
  globalThis.fetch = async (_url, options) => {
    const command = JSON.parse(options.body);
    if (command[0] === "GET") return Response.json({ result: stored });
    if (command[0] === "SET") { stored = command[2]; return Response.json({ result: "OK" }); }
    throw new Error("Unexpected Redis command");
  };
});

after(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("stores provider credentials encrypted and returns only safe metadata", async () => {
  const apiKey = "sk-test-0123456789-very-long-secret-value";
  const saved = await writeAiSettings({
    providers: { openai: { model: "test-model-v1", apiKey }, anthropic: { model: "claude-test-v1" } },
    primary: "openai",
    fallback: "anthropic",
    tasks: {
      "draft-content": { enabled: true, maxOutputTokens: 1024 },
      translate: { enabled: false, maxOutputTokens: 2048 },
      summarize: { enabled: true, maxOutputTokens: 2048 },
      "seo-metadata": { enabled: true, maxOutputTokens: 512 }
    }
  });
  assert.equal(typeof stored, "string");
  assert.equal(stored.includes(apiKey), false);
  assert.equal(JSON.stringify(sanitizeAiSettings(saved)).includes(apiKey), false);
  assert.equal(sanitizeAiSettings(await readAiSettings()).providers.openai.keyPresent, true);
  assert.equal(getAiProviderSecrets(await readAiSettings()).openai, apiKey);
});

test("retains an existing secret when no replacement is supplied and supports explicit removal", async () => {
  const apiKey = "sk-test-retain-this-secret-0123456789";
  const initial = await writeAiSettings({
    providers: { openai: { model: "model-a", apiKey }, anthropic: { model: "model-b" } },
    primary: "openai", fallback: "anthropic",
    tasks: {
      "draft-content": { enabled: true, maxOutputTokens: 2048 },
      translate: { enabled: true, maxOutputTokens: 2048 },
      summarize: { enabled: true, maxOutputTokens: 2048 },
      "seo-metadata": { enabled: true, maxOutputTokens: 2048 }
    }
  });
  const retained = await writeAiSettings({
    providers: { openai: { model: "model-a" } },
    primary: initial.primary, fallback: initial.fallback, tasks: initial.tasks
  });
  assert.equal(getAiProviderSecrets(retained).openai, apiKey);
  const cleared = await writeAiSettings({
    providers: { openai: { model: "model-a", clearKey: true } },
    primary: retained.primary, fallback: retained.fallback, tasks: retained.tasks
  });
  assert.equal(getAiProviderSecrets(cleared).openai, "");
});

test("rejects unsafe routes, invalid model identifiers and incomplete task policies", async () => {
  const current = await readAiSettings();
  await assert.rejects(() => writeAiSettings({ providers: {}, primary: "openai", fallback: "openai" }), /AI_ROUTE_INVALID/);
  await assert.rejects(() => writeAiSettings({ providers: { openai: { model: "bad model" } } }), /AI_MODEL_INVALID/);
  await assert.rejects(() => writeAiSettings({ providers: {}, tasks: { translate: { enabled: true, maxOutputTokens: 256 } } }), /AI_TASKS_INVALID/);
});
