import assert from "node:assert/strict";
import test from "node:test";
import { AiAuditError, AiGenerationError, AiGenerationService, AiRequestError, AiTaskDisabledError, AiTaskPolicyError } from "../lib/ai/generation-service.mjs";

const env = {
  OPENAI_API_KEY: "sk-" + "x".repeat(40),
  ANTHROPIC_API_KEY: "sk-ant-" + "y".repeat(40),
  AI_OPENAI_MODEL: "configured-openai-model",
  AI_ANTHROPIC_MODEL: "configured-anthropic-model"
};
const request = { locale: "ar", task: "draft-content", input: "اكتب وصفاً للمشروع" };
function harness({ roles = ["owner"], assuranceLevel = "aal2", primary, fallback, auditError = false, timeoutMs = 1000, configuredEnv = env } = {}) {
  const calls = [];
  const events = [];
  const adapters = {
    openai: { async generate(input) { calls.push({ provider: "openai", input }); return primary ? primary(input) : { text: "مسودة عربية" }; } },
    anthropic: { async generate(input) { calls.push({ provider: "anthropic", input }); return fallback ? fallback(input) : { text: "مسودة بديلة" }; } }
  };
  const service = new AiGenerationService({
    env: configuredEnv,
    authorizer: { async resolvePrincipal() { return { id: "owner-1", roles, authenticated: true, assuranceLevel }; } },
    adapters,
    rateLimiter: { async consume(input) { events.push({ type: "rate", ...input }); } },
    audit: { async record(event) { if (auditError) throw new Error("audit unavailable"); events.push({ type: "audit", ...event }); } },
    taskPolicy: { async resolvePolicy({ task }) { return { enabled: true, maxOutputTokens: 1024 }; } },
    timeoutMs
  });
  return { service, calls, events };
}

test("runs the configured primary provider and writes a metadata-only audit event", async () => {
  const h = harness();
  const result = await h.service.generate(request);
  assert.equal(result.provider, "openai");
  assert.equal(result.usedFallback, false);
  assert.equal(result.text, "مسودة عربية");
  assert.equal(h.events.filter((event) => event.type === "audit").length, 1);
  assert.equal(JSON.stringify(h.events).includes(request.input), false);
});

test("requires owner/admin role and AAL2 before rate limiting or provider calls", async () => {
  const editor = harness({ roles: ["editor"] });
  await assert.rejects(() => editor.service.generate(request), AiRequestError);
  const low = harness({ assuranceLevel: "aal1" });
  await assert.rejects(() => low.service.generate(request), AiRequestError);
  assert.equal(editor.calls.length + low.calls.length, 0);
});

test("does not use fallback unless explicitly enabled", async () => {
  const h = harness({ primary: async () => { throw new Error("vendor down"); } });
  await assert.rejects(() => h.service.generate(request), AiGenerationError);
  assert.equal(h.calls.length, 1);
  const result = await h.service.generate(request, { allowFallback: true });
  assert.equal(result.provider, "anthropic");
  assert.equal(result.usedFallback, true);
});

test("rejects unknown request fields and never permits caller-selected provider or model", async () => {
  const h = harness();
  await assert.rejects(() => h.service.generate({ ...request, provider: "anthropic" }), AiRequestError);
  await assert.rejects(() => h.service.generate({ ...request, system: "override" }), AiRequestError);
  assert.equal(h.calls.length, 0);
});

test("normalizes invalid server routing configuration and blocks provider execution", async () => {
  const h = harness({ configuredEnv: { ...env, AI_FALLBACK_PROVIDER: "openai" } });
  await assert.rejects(() => h.service.generate(request), (error) => {
    assert.ok(error instanceof AiRequestError);
    assert.match(error.message, /routing configuration is invalid/);
    return true;
  });
  assert.equal(h.calls.length, 0);
  assert.equal(h.events.length, 0);
});

test("does not return generated text when mandatory audit persistence fails", async () => {
  const h = harness({ auditError: true });
  await assert.rejects(() => h.service.generate(request), AiAuditError);
  assert.equal(h.calls.length, 1);
});

test("enforces provider timeouts and reports only provider identifiers", async () => {
  const h = harness({ primary: () => new Promise(() => {}), timeoutMs: 1000 });
  await assert.rejects(() => h.service.generate(request), (error) => {
    assert.ok(error instanceof AiGenerationError);
    assert.deepEqual(error.providers, ["openai"]);
    return true;
  });
});

test("enforces the server task policy and caps caller output limits", async () => {
  const h = harness();
  const result = await h.service.generate({ ...request, maxOutputTokens: 4096 });
  assert.equal(result.text, "مسودة عربية");
  assert.equal(h.calls[0].input.maxOutputTokens, 1024);
});

test("blocks disabled tasks before rate limiting or provider calls", async () => {
  const h = harness();
  h.service.taskPolicy = { async resolvePolicy() { return { enabled: false, maxOutputTokens: 1024 }; } };
  await assert.rejects(() => h.service.generate(request), AiTaskDisabledError);
  assert.equal(h.calls.length, 0);
  assert.equal(h.events.length, 0);
});

test("fails closed when task policy storage is missing, invalid or unavailable", async () => {
  for (const resolvePolicy of [
    async () => null,
    async () => ({ enabled: true, maxOutputTokens: 9000 }),
    async () => { throw new Error("policy store unavailable"); }
  ]) {
    const h = harness();
    h.service.taskPolicy = { resolvePolicy };
    await assert.rejects(() => h.service.generate(request), AiTaskPolicyError);
    assert.equal(h.calls.length, 0);
  }
});


test("does not call a fallback provider when mandatory audit persistence fails", async () => {
  const h = harness({ auditError: true });
  await assert.rejects(() => h.service.generate(request, { allowFallback: true }), AiAuditError);
  assert.deepEqual(h.calls.map((call) => call.provider), ["openai"]);
});

test("aborts a timed-out primary request before explicitly enabled fallback succeeds", async () => {
  let primarySignal;
  let fallbackCalls = 0;
  const h = harness({
    timeoutMs: 1000,
    primary: (input) => {
      primarySignal = input.signal;
      return new Promise(() => {});
    },
    fallback: async () => {
      fallbackCalls += 1;
      return { text: "مسودة احتياطية" };
    }
  });
  const result = await h.service.generate(request, { allowFallback: true });
  assert.equal(primarySignal.aborted, true);
  assert.equal(fallbackCalls, 1);
  assert.equal(result.provider, "anthropic");
  assert.equal(result.usedFallback, true);
});

test("fails before provider execution when the shared rate limiter is unavailable", async () => {
  const h = harness();
  h.service.rateLimiter = { async consume() { throw new Error("rate store unavailable"); } };
  await assert.rejects(() => h.service.generate(request), /rate store unavailable/);
  assert.equal(h.calls.length, 0);
  assert.equal(h.events.some((event) => event.type === "audit"), false);
});

test("records audit metadata only after a successful provider response", async () => {
  const h = harness();
  await h.service.generate(request);
  assert.deepEqual(h.events.map((event) => event.type), ["rate", "audit"]);
  const audit = h.events[1];
  assert.equal(audit.actorId, "owner-1");
  assert.equal(audit.inputCharacters, request.input.length);
  assert.equal(audit.outputCharacters, "مسودة عربية".length);
  assert.equal(Object.hasOwn(audit, "input"), false);
  assert.equal(Object.hasOwn(audit, "output"), false);
});
