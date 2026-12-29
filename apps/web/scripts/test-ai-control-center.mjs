import assert from "node:assert/strict";
import test from "node:test";
import { createAiControlDraft, validateAiControlDraft } from "../lib/ai/control-center-model.mjs";

const snapshot = {
  providers: [
    { id: "openai", company: "OpenAI", label: "OpenAI", model: "model-a", configured: true, keyPresent: true, modelValid: true, capabilities: ["text-generation"] },
    { id: "anthropic", company: "Anthropic", label: "Anthropic", model: "model-b", configured: true, keyPresent: true, modelValid: true, capabilities: ["text-generation"] }
  ],
  routing: { primary: "openai", fallback: "anthropic", ready: true, fallbackReady: true, crossCompanyFallback: true }
};

test("creates a complete local draft from sanitized server status", () => {
  const draft = createAiControlDraft(snapshot);
  assert.equal(draft.primary, "openai");
  assert.equal(draft.fallback, "anthropic");
  assert.equal(Object.keys(draft.tasks).length, 4);
  assert.equal(draft.tasks.translate.enabled, true);
});

test("validates cross-company routes and bounded task output limits", () => {
  const draft = createAiControlDraft(snapshot);
  assert.equal(validateAiControlDraft(draft, snapshot).primary, "openai");
  draft.tasks.translate.maxOutputTokens = 9000;
  assert.throws(() => validateAiControlDraft(draft, snapshot), /output limit/);
});

test("rejects same-provider primary and fallback", () => {
  const draft = createAiControlDraft(snapshot);
  draft.fallback = draft.primary;
  assert.throws(() => validateAiControlDraft(draft, snapshot), /different supported providers/);
});

test("rejects unconfigured providers and same-company fallbacks", () => {
  const draft = createAiControlDraft(snapshot);
  const unavailable = { ...snapshot, providers: snapshot.providers.map((p) => p.id === "anthropic" ? { ...p, configured: false } : p) };
  assert.throws(() => validateAiControlDraft(draft, unavailable), /fallback provider is not configured/);
  const sameCompany = { ...snapshot, providers: snapshot.providers.map((p) => ({ ...p, company: "SameCo" })) };
  assert.throws(() => validateAiControlDraft(draft, sameCompany), /different supported companies/);
});

test("rejects unknown task keys and incomplete task policies", () => {
  const draft = createAiControlDraft(snapshot);
  draft.tasks.unknown = { enabled: true, maxOutputTokens: 100 };
  assert.throws(() => validateAiControlDraft(draft, snapshot), /unsupported task/);
  const clean = createAiControlDraft(snapshot);
  delete clean.tasks.translate;
  assert.throws(() => validateAiControlDraft(clean, snapshot), /All supported AI task policies/);
});


test("returns stable validation codes for localized control-center feedback", () => {
  const draft = createAiControlDraft(snapshot);
  draft.fallback = draft.primary;
  assert.throws(() => validateAiControlDraft(draft, snapshot), error => error.code === "AI_CONTROL_INVALID_ROUTE");

  const companyMismatch = { ...snapshot, providers: snapshot.providers.map((provider) => ({ ...provider, company: "SameCo" })) };
  assert.throws(() => validateAiControlDraft(createAiControlDraft(snapshot), companyMismatch), error => error.code === "AI_CONTROL_COMPANY_MISMATCH");

  const unavailablePrimary = { ...snapshot, providers: snapshot.providers.map((provider) => provider.id === "openai" ? { ...provider, configured: false } : provider) };
  assert.throws(() => validateAiControlDraft(createAiControlDraft(snapshot), unavailablePrimary), error => error.code === "AI_CONTROL_PRIMARY_UNAVAILABLE");

  const incomplete = createAiControlDraft(snapshot);
  delete incomplete.tasks.translate;
  assert.throws(() => validateAiControlDraft(incomplete, snapshot), error => error.code === "AI_CONTROL_MISSING_TASKS");
});
