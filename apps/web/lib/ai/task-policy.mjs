const TASKS = Object.freeze(["draft-content", "translate", "summarize", "seo-metadata"]);
const DEFAULT_MAX_OUTPUT_TOKENS = 2048;
const MAX_POLICY_BYTES = 8192;

export class AiTaskPolicyConfigurationError extends Error {
  code = "AI_TASK_POLICY_CONFIGURATION_INVALID";
  constructor() {
    super("The server-side AI task policy is missing or invalid.");
    this.name = "AiTaskPolicyConfigurationError";
  }
}

function parsePolicy(env) {
  const raw = env.AI_TASK_POLICY_JSON;
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_POLICY_BYTES) {
    throw new AiTaskPolicyConfigurationError();
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new AiTaskPolicyConfigurationError(); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new AiTaskPolicyConfigurationError();
  const keys = Object.keys(parsed);
  if (keys.length !== TASKS.length || keys.some((key) => !TASKS.includes(key))) throw new AiTaskPolicyConfigurationError();
  const normalized = {};
  for (const task of TASKS) {
    const value = parsed[task];
    if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some((key) => !["enabled", "maxOutputTokens"].includes(key)) ||
      typeof value.enabled !== "boolean" ||
      !Number.isInteger(value.maxOutputTokens) ||
      value.maxOutputTokens < 64 || value.maxOutputTokens > 8192) {
      throw new AiTaskPolicyConfigurationError();
    }
    normalized[task] = Object.freeze({ enabled: value.enabled, maxOutputTokens: value.maxOutputTokens });
  }
  return Object.freeze(normalized);
}

export function createEnvironmentAiTaskPolicy({ env = process.env } = {}) {
  return Object.freeze({
    async resolvePolicy({ actorId, task } = {}) {
      if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 128 || !TASKS.includes(task)) {
        throw new AiTaskPolicyConfigurationError();
      }
      const policy = parsePolicy(env);
      return policy[task];
    }
  });
}

export const aiTaskPolicyConstants = Object.freeze({
  tasks: TASKS,
  defaultMaxOutputTokens: DEFAULT_MAX_OUTPUT_TOKENS,
  maxPolicyBytes: MAX_POLICY_BYTES
});
