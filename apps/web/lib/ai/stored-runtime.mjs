import { readAiSettings, getAiProviderSecrets } from "./ai-settings-store.mjs";
import { createHttpAiProviderAdapters } from "./http-provider-adapters.mjs";
import { createPostgresAiRuntime } from "./postgres-runtime.mjs";

/**
 * Build a request-scoped resolver that reads encrypted provider credentials and
 * task policies from the owner-managed settings store. Infrastructure remains
 * explicitly injected by the host application; this module never creates a
 * database pool or invents an audit/auth implementation.
 */
export function createStoredAiRuntimeResolver({ getInfrastructure, env = process.env, fetchImpl = globalThis.fetch } = {}) {
  if (typeof getInfrastructure !== "function") {
    throw new TypeError("A trusted AI infrastructure factory is required.");
  }
  if (typeof fetchImpl !== "function") {
    throw new TypeError("A server-side fetch implementation is required.");
  }

  return async function resolveStoredAiRuntime(request) {
    if (!(request instanceof Request)) throw new TypeError("A Web Request is required.");
    const infrastructure = await getInfrastructure({ request });
    if (!infrastructure || typeof infrastructure !== "object") return null;

    const settings = await readAiSettings();
    const secrets = getAiProviderSecrets(settings);
    const runtimeEnv = {
      ...env,
      OPENAI_API_KEY: secrets.openai,
      ANTHROPIC_API_KEY: secrets.anthropic,
      AI_OPENAI_MODEL: settings.providers.openai.model,
      AI_ANTHROPIC_MODEL: settings.providers.anthropic.model,
      AI_PRIMARY_PROVIDER: settings.primary,
      AI_FALLBACK_PROVIDER: settings.fallback
    };
    const taskPolicy = Object.freeze({
      async resolvePolicy({ task }) {
        const policy = settings.tasks[task];
        if (!policy) throw new Error("AI_TASK_POLICY_UNKNOWN");
        return Object.freeze({ enabled: policy.enabled, maxOutputTokens: policy.maxOutputTokens });
      }
    });
    const adapters = createHttpAiProviderAdapters({ env: runtimeEnv, fetchImpl });
    const runtime = createPostgresAiRuntime({
      ...infrastructure,
      env: runtimeEnv,
      adapters,
      taskPolicy
    });
    return runtime.handler;
  };
}
