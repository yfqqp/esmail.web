import { createAiHttpHandler } from "./ai-http-handler.mjs";
import { createAiRateLimiter } from "./ai-rate-limiter.mjs";
import { createPostgresAiRateLimitStore } from "./postgres-rate-limit-store.mjs";
import { AiGenerationService } from "./generation-service.mjs";
import { createEnvironmentAiTaskPolicy } from "./task-policy.mjs";

/**
 * Compose the server-side AI stack over injected infrastructure.
 * This module does not open connections, register routes or execute migrations.
 */
export function createPostgresAiRuntime({
  pool, env = process.env, authorizer, adapters, audit, verifyRequest,
  taskPolicy: suppliedTaskPolicy, limits, clock, timeoutMs, maxBodyBytes
} = {}) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") {
    throw new TypeError("An injected PostgreSQL pool is required.");
  }
  if (!authorizer || typeof authorizer.resolvePrincipal !== "function") {
    throw new TypeError("A trusted request-scoped AI authorizer is required.");
  }
  if (!adapters || typeof adapters !== "object" || Array.isArray(adapters)) {
    throw new TypeError("Explicit AI provider adapters are required.");
  }
  if (!audit || typeof audit.record !== "function") {
    throw new TypeError("A durable AI audit writer is required.");
  }
  if (typeof verifyRequest !== "function") {
    throw new TypeError("A same-origin, session and CSRF request verifier is required.");
  }

  const taskPolicy = suppliedTaskPolicy ?? createEnvironmentAiTaskPolicy({ env });
  if (!taskPolicy || typeof taskPolicy.resolvePolicy !== "function") {
    throw new TypeError("A valid server-side AI task policy reader is required.");
  }
  const rateLimitStore = createPostgresAiRateLimitStore(pool);
  const rateLimiter = createAiRateLimiter({
    store: rateLimitStore,
    ...(limits ? { limits } : {}),
    ...(clock ? { clock } : {})
  });
  const service = new AiGenerationService({
    env, authorizer, adapters, rateLimiter, audit, taskPolicy,
    ...(timeoutMs === undefined ? {} : { timeoutMs })
  });
  const handler = createAiHttpHandler({
    service, verifyRequest,
    ...(maxBodyBytes === undefined ? {} : { maxBodyBytes })
  });

  return Object.freeze({ handler, service, rateLimiter, rateLimitStore });
}
