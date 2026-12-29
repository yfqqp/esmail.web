import assert from "node:assert/strict";
import test from "node:test";
import { AiTaskPolicyConfigurationError, createEnvironmentAiTaskPolicy } from "../lib/ai/task-policy.mjs";

const config = Object.fromEntries(["draft-content", "translate", "summarize", "seo-metadata"].map((task) => [task, { enabled: true, maxOutputTokens: 1024 }]));

test("resolves a validated server-side task policy without accepting caller overrides", async () => {
  const policy = createEnvironmentAiTaskPolicy({ env: { AI_TASK_POLICY_JSON: JSON.stringify(config) } });
  assert.deepEqual(await policy.resolvePolicy({ actorId: "owner-1", task: "translate" }), { enabled: true, maxOutputTokens: 1024 });
});

test("supports disabling one task and independent output budgets", async () => {
  const value = structuredClone(config);
  value.translate = { enabled: false, maxOutputTokens: 256 };
  const policy = createEnvironmentAiTaskPolicy({ env: { AI_TASK_POLICY_JSON: JSON.stringify(value) } });
  assert.deepEqual(await policy.resolvePolicy({ actorId: "owner-1", task: "translate" }), { enabled: false, maxOutputTokens: 256 });
  assert.deepEqual(await policy.resolvePolicy({ actorId: "owner-1", task: "summarize" }), { enabled: true, maxOutputTokens: 1024 });
});

test("fails closed for missing, malformed, oversized or incomplete configuration", async () => {
  for (const raw of [undefined, "{", "x".repeat(8193), JSON.stringify({ "draft-content": config["draft-content"] })]) {
    const policy = createEnvironmentAiTaskPolicy({ env: { AI_TASK_POLICY_JSON: raw } });
    await assert.rejects(() => policy.resolvePolicy({ actorId: "owner-1", task: "draft-content" }), AiTaskPolicyConfigurationError);
  }
});

test("rejects unknown task keys, extra policy fields and invalid limits", async () => {
  const invalid = [
    { ...config, surprise: { enabled: true, maxOutputTokens: 512 } },
    { ...config, translate: { enabled: true, maxOutputTokens: 512, provider: "openai" } },
    { ...config, summarize: { enabled: true, maxOutputTokens: 9000 } },
    { ...config, "seo-metadata": { enabled: "yes", maxOutputTokens: 512 } }
  ];
  for (const value of invalid) {
    const policy = createEnvironmentAiTaskPolicy({ env: { AI_TASK_POLICY_JSON: JSON.stringify(value) } });
    await assert.rejects(() => policy.resolvePolicy({ actorId: "owner-1", task: "summarize" }), AiTaskPolicyConfigurationError);
  }
});

test("rejects invalid actors and unknown task identifiers", async () => {
  const policy = createEnvironmentAiTaskPolicy({ env: { AI_TASK_POLICY_JSON: JSON.stringify(config) } });
  await assert.rejects(() => policy.resolvePolicy({ actorId: "", task: "translate" }), AiTaskPolicyConfigurationError);
  await assert.rejects(() => policy.resolvePolicy({ actorId: "owner-1", task: "delete-everything" }), AiTaskPolicyConfigurationError);
});
