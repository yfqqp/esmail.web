export const AI_CONTROL_TASKS = Object.freeze([
  Object.freeze({ id: "draft-content", label: "Content drafting", locales: ["ar", "en", "ru"], defaultEnabled: true }),
  Object.freeze({ id: "translate", label: "Translation", locales: ["ar", "en", "ru"], defaultEnabled: true }),
  Object.freeze({ id: "summarize", label: "Summarization", locales: ["ar", "en", "ru"], defaultEnabled: true }),
  Object.freeze({ id: "seo-metadata", label: "SEO metadata", locales: ["ar", "en", "ru"], defaultEnabled: true })
]);

const PROVIDERS = Object.freeze(["openai", "anthropic"]);

function fail(code, message, ErrorType = TypeError) {
  const error = new ErrorType(message);
  error.code = code;
  throw error;
}

export function createAiControlDraft(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.providers)) throw new TypeError("A sanitized provider snapshot is required.");
  const configured = snapshot.providers.filter((provider) => provider.configured).map((provider) => provider.id);
  const primary = snapshot.routing?.primary ?? (configured.includes("openai") ? "openai" : configured[0] ?? "openai");
  const fallback = snapshot.routing?.fallback ?? PROVIDERS.find((id) => id !== primary) ?? "anthropic";
  return {
    primary,
    fallback,
    tasks: Object.fromEntries(AI_CONTROL_TASKS.map((task) => [task.id, { enabled: task.defaultEnabled, maxOutputTokens: 2048 }]))
  };
}

export function validateAiControlDraft(draft, snapshot) {
  if (!draft || typeof draft !== "object" || !snapshot || !Array.isArray(snapshot.providers)) {
    fail("AI_CONTROL_INVALID_INPUT", "A valid AI control draft and provider snapshot are required.");
  }
  if (!PROVIDERS.includes(draft.primary) || !PROVIDERS.includes(draft.fallback) || draft.primary === draft.fallback) {
    fail("AI_CONTROL_INVALID_ROUTE", "Primary and fallback must be different supported providers.");
  }
  const byId = new Map(snapshot.providers.map((provider) => [provider.id, provider]));
  const primary = byId.get(draft.primary);
  const fallback = byId.get(draft.fallback);
  if (!primary || !fallback || primary.company === fallback.company) {
    fail("AI_CONTROL_COMPANY_MISMATCH", "Primary and fallback must belong to different supported companies.");
  }
  if (!primary.configured) fail("AI_CONTROL_PRIMARY_UNAVAILABLE", "The selected primary provider is not configured on the server.", Error);
  if (!fallback.configured) fail("AI_CONTROL_FALLBACK_UNAVAILABLE", "The selected fallback provider is not configured on the server.", Error);
  const taskEntries = Object.entries(draft.tasks ?? {});
  if (taskEntries.some(([id, value]) => !AI_CONTROL_TASKS.some((task) => task.id === id) || !value || typeof value.enabled !== "boolean" || !Number.isInteger(value.maxOutputTokens) || value.maxOutputTokens < 64 || value.maxOutputTokens > 8192)) {
    fail("AI_CONTROL_INVALID_TASK_POLICY", "Task controls contain an unsupported task or invalid output limit.");
  }
  if (taskEntries.length !== AI_CONTROL_TASKS.length) fail("AI_CONTROL_MISSING_TASKS", "All supported AI task policies must be present.");
  return Object.freeze({
    primary: draft.primary,
    fallback: draft.fallback,
    tasks: Object.freeze(Object.fromEntries(taskEntries.map(([id, value]) => [id, Object.freeze({ enabled: value.enabled, maxOutputTokens: value.maxOutputTokens })])))
  });
}
