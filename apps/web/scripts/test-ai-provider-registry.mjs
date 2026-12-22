import assert from "node:assert/strict";
import test from "node:test";
import { getAiProviderRegistry, getAiProviderStatus, resolveAiRoutingPolicy, validateAiGenerationRequest } from "../lib/ai/provider-registry.mjs";

const env = {
  OPENAI_API_KEY: "sk-" + "x".repeat(40),
  ANTHROPIC_API_KEY: "sk-ant-" + "y".repeat(40),
  AI_OPENAI_MODEL: "configured-openai-model",
  AI_ANTHROPIC_MODEL: "configured-anthropic-model"
};

test("registers two providers from different companies without exposing credentials", () => {
  const registry = getAiProviderRegistry(env);
  assert.deepEqual(registry.map((item) => item.id), ["openai", "anthropic"]);
  assert.notEqual(registry[0].company, registry[1].company);
  assert.equal(registry.every((item) => item.configured), true);
  assert.equal(JSON.stringify(registry).includes(env.OPENAI_API_KEY), false);
  assert.equal(JSON.stringify(registry).includes(env.ANTHROPIC_API_KEY), false);
  assert.equal(JSON.stringify(getAiProviderStatus(env)).includes("API_KEY"), false);
});

test("reports missing or malformed credentials and model configuration without revealing values", () => {
  const status = getAiProviderStatus({ OPENAI_API_KEY: "short", AI_OPENAI_MODEL: "bad model" });
  assert.equal(status[0].configured, false);
  assert.equal(status[0].keyPresent, false);
  assert.equal(status[0].modelValid, false);
  assert.equal(status[1].configured, false);
});

test("rejects malformed, oversized and control-character API keys without exposing them", () => {\n  for (const key of ["x".repeat(19), "x".repeat(513), "x".repeat(24) + "\\n"]) {\n    const status = getAiProviderStatus({ OPENAI_API_KEY: key, AI_OPENAI_MODEL: "model-valid-123" });\n    assert.equal(status[0].keyPresent, false);\n    assert.equal(status[0].configured, false);\n    assert.equal(JSON.stringify(status).includes(key), false);\n  }\n});\n\ntest("requires a cross-provider fallback and rejects unknown provider configuration", () => {
  const route = resolveAiRoutingPolicy(env);
  assert.equal(route.ready, true);
  assert.equal(route.fallbackReady, true);
  assert.equal(route.crossCompanyFallback, true);
  assert.throws(() => resolveAiRoutingPolicy({ ...env, AI_FALLBACK_PROVIDER: "openai" }));
  assert.throws(() => resolveAiRoutingPolicy({ ...env, AI_PRIMARY_PROVIDER: "unknown" }));
});

test("does not claim readiness when the primary provider is not configured", () => {
  const route = resolveAiRoutingPolicy({});
  assert.equal(route.ready, false);
  assert.equal(route.primary, null);
  assert.equal(route.fallback, null);
});

test("validates localized bounded generation requests", () => {
  const request = validateAiGenerationRequest({
    provider: "openai", model: env.AI_OPENAI_MODEL, locale: "ar", task: "draft-content", input: "اكتب وصفاً للمشروع", maxOutputTokens: 1024
  }, env);
  assert.equal(request.locale, "ar");
  assert.equal(request.maxOutputTokens, 1024);
  assert.throws(() => validateAiGenerationRequest({ ...request, locale: "fr" }, env));
  assert.throws(() => validateAiGenerationRequest({ ...request, task: "run-code" }, env));
  assert.throws(() => validateAiGenerationRequest({ ...request, input: "x".repeat(30001) }, env));
  assert.throws(() => validateAiGenerationRequest({ ...request, maxOutputTokens: 9000 }, env));
  assert.throws(() => validateAiGenerationRequest({ ...request, systemPrompt: "override" }, env));
  assert.throws(() => validateAiGenerationRequest({ ...request, model: "unconfigured-model" }, env));
  assert.throws(() => validateAiGenerationRequest(request));
  assert.throws(() => validateAiGenerationRequest({ ...request, provider: "anthropic" }, env));
});
