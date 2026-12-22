const PROVIDERS = Object.freeze({
  openai: Object.freeze({
    id: "openai",
    company: "OpenAI",
    label: "OpenAI",
    endpoint: "https://api.openai.com/v1/responses",
    apiKeyEnv: "OPENAI_API_KEY",
    modelEnv: "AI_OPENAI_MODEL",
    defaultModel: null,
    capabilities: ["text-generation", "structured-output"]
  }),
  anthropic: Object.freeze({
    id: "anthropic",
    company: "Anthropic",
    label: "Anthropic",
    endpoint: "https://api.anthropic.com/v1/messages",
    apiKeyEnv: "ANTHROPIC_API_KEY",
    modelEnv: "AI_ANTHROPIC_MODEL",
    defaultModel: null,
    capabilities: ["text-generation", "structured-output"]
  })
});

const MODEL_ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,119}$/;
const PROVIDER_IDS = Object.freeze(Object.keys(PROVIDERS));

function hasSecret(value) {
  return typeof value === "string" && value.length >= 20 && value.length <= 512 && value === value.trim() && !/[\\u0000-\\u001f\\u007f]/.test(value);
}

function safeModel(value) {
  return typeof value === "string" && MODEL_ID.test(value) ? value : null;
}

function describeProvider(id, env) {
  const provider = PROVIDERS[id];
  const apiKey = env[provider.apiKeyEnv];
  const model = safeModel(env[provider.modelEnv]);
  return Object.freeze({
    id: provider.id,
    company: provider.company,
    label: provider.label,
    endpoint: provider.endpoint,
    model,
    configured: hasSecret(apiKey) && model !== null,
    keyPresent: hasSecret(apiKey),
    modelValid: model !== null,
    capabilities: provider.capabilities
  });
}

export function getAiProviderRegistry(env = {}) {
  return Object.freeze(PROVIDER_IDS.map((id) => describeProvider(id, env)));
}

export function getAiProviderStatus(env = {}) {
  return getAiProviderRegistry(env).map(({ id, company, label, model, configured, keyPresent, modelValid, capabilities }) => ({
    id, company, label, model, configured, keyPresent, modelValid, capabilities
  }));
}

export function resolveAiRoutingPolicy(env = {}) {
  const providers = getAiProviderRegistry(env);
  const primaryId = env.AI_PRIMARY_PROVIDER || "openai";
  const fallbackId = env.AI_FALLBACK_PROVIDER || "anthropic";
  if (!PROVIDER_IDS.includes(primaryId)) throw new TypeError("AI_PRIMARY_PROVIDER must identify a supported provider.");
  if (!PROVIDER_IDS.includes(fallbackId)) throw new TypeError("AI_FALLBACK_PROVIDER must identify a supported provider.");
  if (primaryId === fallbackId) throw new TypeError("Primary and fallback AI providers must belong to different providers.");
  const primary = providers.find((provider) => provider.id === primaryId);
  const fallback = providers.find((provider) => provider.id === fallbackId);
  return Object.freeze({
    primary: primary.configured ? primary.id : null,
    fallback: fallback.configured ? fallback.id : null,
    ready: primary.configured,
    fallbackReady: fallback.configured,
    crossCompanyFallback: primary.company !== fallback.company
  });
}

export function validateAiGenerationRequest(input, env = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("A generation request object is required.");
  const allowed = new Set(["provider", "model", "locale", "task", "input", "maxOutputTokens"]);
  for (const key of Object.keys(input)) if (!allowed.has(key)) throw new TypeError("Unsupported AI request field: " + key);
  if (!PROVIDER_IDS.includes(input.provider)) throw new TypeError("Unsupported AI provider.");
  const provider = describeProvider(input.provider, env);
  if (!provider.configured || !safeModel(input.model) || input.model !== provider.model) {
    throw new TypeError("The requested model must exactly match a configured provider with a valid server-side key.");
  }
  if (!["ar", "en", "ru"].includes(input.locale)) throw new TypeError("AI output locale must be ar, en or ru.");
  if (!["draft-content", "translate", "summarize", "seo-metadata"].includes(input.task)) throw new TypeError("Unsupported AI task.");
  if (typeof input.input !== "string" || input.input.trim().length === 0 || input.input.length > 30000) throw new TypeError("AI input must contain between 1 and 30,000 characters.");
  const maxOutputTokens = input.maxOutputTokens ?? 2048;
  if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 64 || maxOutputTokens > 8192) throw new RangeError("AI output limit must be between 64 and 8,192 tokens.");
  return Object.freeze({
    provider: input.provider,
    model: input.model,
    locale: input.locale,
    task: input.task,
    input: input.input,
    maxOutputTokens
  });
}

export const aiProviderConstants = Object.freeze({
  providerIds: PROVIDER_IDS,
  locales: Object.freeze(["ar", "en", "ru"]),
  tasks: Object.freeze(["draft-content", "translate", "summarize", "seo-metadata"]),
  maxInputCharacters: 30000,
  maxOutputTokens: 8192
});
