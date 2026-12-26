import { getAiProviderRegistry, resolveAiRoutingPolicy, validateAiGenerationRequest } from "./provider-registry.mjs";
import { buildAiTaskMessages } from "./task-prompts.mjs";
import { hasCmsCapability } from "../cms/permissions.mjs";

const INPUT_FIELDS = new Set(["locale", "task", "input", "maxOutputTokens"]);
const DEFAULT_TIMEOUT_MS = 30_000;

export class AiGenerationError extends Error {
  code = "AI_GENERATION_FAILED";
  providers;
  constructor(providers) {
    super("AI generation could not be completed by the configured provider route.");
    this.name = "AiGenerationError";
    this.providers = Object.freeze([...providers]);
  }
}

export class AiAuditError extends Error {
  code = "AI_AUDIT_FAILED";
  constructor() {
    super("AI usage could not be recorded; generated content was withheld.");
    this.name = "AiAuditError";
  }
}

export class AiTaskPolicyError extends Error {
  code = "AI_TASK_POLICY_UNAVAILABLE";
  constructor() { super("The AI task policy is unavailable or invalid; generation was blocked."); this.name = "AiTaskPolicyError"; }
}

export class AiTaskDisabledError extends Error {
  code = "AI_TASK_DISABLED";
  constructor() { super("This AI task is disabled by the active server policy."); this.name = "AiTaskDisabledError"; }
}

export class AiRequestError extends Error {
  code = "AI_INVALID_REQUEST";
  constructor(message) {
    super(message);
    this.name = "AiRequestError";
  }
}

function normalizeInput(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AiRequestError("A generation request object is required.");
  }
  const input = value;
  if (Object.keys(input).some((key) => !INPUT_FIELDS.has(key))) {
    throw new AiRequestError("The generation request contains unsupported fields.");
  }
  if (typeof input.locale !== "string" || typeof input.task !== "string" || typeof input.input !== "string") {
    throw new AiRequestError("Task, locale and source material are required.");
  }
  return {
    locale: input.locale,
    task: input.task,
    input: input.input,
    ...(input.maxOutputTokens === undefined ? {} : { maxOutputTokens: input.maxOutputTokens })
  };
}

function withTimeout(adapter, request, timeoutMs) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("provider_timeout"));
    }, timeoutMs);
  });
  const execution = Promise.resolve().then(() => adapter.generate({ ...request, signal: controller.signal }));
  return Promise.race([execution, timeout]).finally(() => clearTimeout(timer));
}

export class AiGenerationService {
  constructor({ env = process.env, authorizer, adapters, rateLimiter, audit, taskPolicy, timeoutMs = DEFAULT_TIMEOUT_MS }) {
    if (!authorizer || typeof authorizer.resolvePrincipal !== "function") throw new TypeError("An authenticated AI authorizer is required.");
    if (!adapters || typeof adapters !== "object") throw new TypeError("Provider adapters are required.");
    if (!rateLimiter || typeof rateLimiter.consume !== "function") throw new TypeError("An AI rate limiter is required.");
    if (!audit || typeof audit.record !== "function") throw new TypeError("An AI audit writer is required.");
    if (!taskPolicy || typeof taskPolicy.resolvePolicy !== "function") throw new TypeError("A server-side AI task policy reader is required.");
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120_000) throw new RangeError("AI timeout must be between 1 and 120 seconds.");
    this.env = env;
    this.authorizer = authorizer;
    this.adapters = adapters;
    this.rateLimiter = rateLimiter;
    this.audit = audit;
    this.taskPolicy = taskPolicy;
    this.timeoutMs = timeoutMs;
  }

  async generate(value, { allowFallback = false, httpRequest } = {}) {
    const input = normalizeInput(value);
    const principal = await this.authorizer.resolvePrincipal({ request: httpRequest });
    if (!principal || !hasCmsCapability(principal, "ai:manage")) {
      throw new AiRequestError("AI generation requires an authorized owner/admin principal at AAL2.");
    }
    let taskPolicy;
    try {
      taskPolicy = await this.taskPolicy.resolvePolicy({ actorId: principal.id, task: input.task });
    } catch {
      throw new AiTaskPolicyError();
    }
    if (!taskPolicy || typeof taskPolicy.enabled !== "boolean" || !Number.isInteger(taskPolicy.maxOutputTokens) || taskPolicy.maxOutputTokens < 64 || taskPolicy.maxOutputTokens > 8192) {
      throw new AiTaskPolicyError();
    }
    if (!taskPolicy.enabled) throw new AiTaskDisabledError();

    let route;
    let registry;
    try {
      route = resolveAiRoutingPolicy(this.env);
      registry = getAiProviderRegistry(this.env);
    } catch {
      throw new AiRequestError("The server-side AI provider routing configuration is invalid.");
    }
    const primary = registry.find((provider) => provider.id === route.primary);
    if (!primary || !primary.configured) throw new AiRequestError("The primary AI provider is not configured.");
    const requestedOutputLimit = input.maxOutputTokens ?? taskPolicy.maxOutputTokens;
    const request = validateAiGenerationRequest({
      ...input,
      maxOutputTokens: Math.min(requestedOutputLimit, taskPolicy.maxOutputTokens),
      provider: primary.id,
      model: primary.model
    }, this.env);
    await this.rateLimiter.consume({ actorId: principal.id, task: request.task });
    const messages = buildAiTaskMessages(request);
    const candidates = [primary];
    if (allowFallback && route.fallbackReady && route.fallback) {
      const fallback = registry.find((provider) => provider.id === route.fallback);
      if (fallback?.configured) candidates.push(fallback);
    }

    const failures = [];
    for (const [index, provider] of candidates.entries()) {
      const adapter = this.adapters[provider.id];
      if (!adapter || typeof adapter.generate !== "function") {
        failures.push(provider.id);
        continue;
      }
      let output;
      try {
        const response = await withTimeout(adapter, {
          model: provider.model,
          system: messages.system,
          user: messages.user,
          maxOutputTokens: request.maxOutputTokens
        }, this.timeoutMs);
        output = typeof response === "string" ? response : response?.text;
        if (typeof output !== "string" || !output.trim() || output.length > 100_000) {
          throw new Error("invalid_provider_response");
        }
      } catch {
        failures.push(provider.id);
        continue;
      }

      // Audit persistence is deliberately outside the provider-failure catch:
      // a failed audit must never trigger a second vendor call.
      try {
        await this.audit.record({
        actorId: principal.id,
        task: request.task,
        locale: request.locale,
        provider: provider.id,
        model: provider.model,
        usedFallback: index > 0,
        inputCharacters: request.input.length,
        outputCharacters: output.length
      });

      } catch {
        throw new AiAuditError();
      }
      return Object.freeze({
        text: output.trim(),
        provider: provider.id,
        model: provider.model,
        usedFallback: index > 0
      });
    }
    throw new AiGenerationError(failures);
  }
}
