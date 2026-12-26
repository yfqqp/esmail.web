const TASKS = Object.freeze(["draft-content", "translate", "summarize", "seo-metadata"]);
const DEFAULT_LIMITS = Object.freeze({
  "draft-content": Object.freeze({ limit: 12, windowMs: 60_000 }),
  translate: Object.freeze({ limit: 20, windowMs: 60_000 }),
  summarize: Object.freeze({ limit: 20, windowMs: 60_000 }),
  "seo-metadata": Object.freeze({ limit: 30, windowMs: 60_000 })
});
const MAX_WINDOW_MS = 24 * 60 * 60 * 1000;

export class AiRateLimitError extends Error {
  code = "AI_RATE_LIMITED";
  retryAfterSeconds;
  constructor(retryAfterSeconds) {
    super("The AI request limit has been reached.");
    this.name = "AiRateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
export class AiRateLimitStoreError extends Error {
  code = "AI_RATE_LIMIT_UNAVAILABLE";
  constructor() {
    super("The AI rate-limit store is unavailable; generation was blocked.");
    this.name = "AiRateLimitStoreError";
  }
}

function validateLimits(limits) {
  if (!limits || typeof limits !== "object" || Array.isArray(limits) ||
      Object.keys(limits).length !== TASKS.length ||
      Object.keys(limits).some((task) => !TASKS.includes(task))) {
    throw new TypeError("A complete per-task AI rate-limit policy is required.");
  }
  const normalized = {};
  for (const task of TASKS) {
    const value = limits[task];
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        !Number.isInteger(value.limit) || value.limit < 1 || value.limit > 10_000 ||
        !Number.isInteger(value.windowMs) || value.windowMs < 1000 || value.windowMs > MAX_WINDOW_MS) {
      throw new TypeError("An AI rate-limit policy contains invalid bounds.");
    }
    normalized[task] = Object.freeze({ limit: value.limit, windowMs: value.windowMs });
  }
  return Object.freeze(normalized);
}

export function createAiRateLimiter({ store, limits = DEFAULT_LIMITS, clock = Date.now } = {}) {
  if (!store || typeof store.consume !== "function") throw new TypeError("An atomic AI rate-limit store is required.");
  if (typeof clock !== "function") throw new TypeError("An AI rate-limit clock is required.");
  const policy = validateLimits(limits);
  return Object.freeze({
    async consume({ actorId, task } = {}) {
      if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 128 || !TASKS.includes(task)) {
        throw new TypeError("A valid actor and AI task are required for rate limiting.");
      }
      const now = clock();
      if (!Number.isSafeInteger(now) || now < 0) throw new AiRateLimitStoreError();
      const { limit, windowMs } = policy[task];
      let result;
      try {
        result = await store.consume({ actorId, task, limit, windowMs, now });
      } catch {
        throw new AiRateLimitStoreError();
      }
      if (!result || typeof result.allowed !== "boolean") throw new AiRateLimitStoreError();
      if (!result.allowed) {
        const retry = result.retryAfterSeconds;
        if (!Number.isInteger(retry) || retry < 1 || retry > Math.ceil(windowMs / 1000)) throw new AiRateLimitStoreError();
        throw new AiRateLimitError(retry);
      }
      return Object.freeze({ remaining: Number.isInteger(result.remaining) && result.remaining >= 0 ? result.remaining : null });
    }
  });
}

/**
 * Process-local reference store for tests and single-process development only.
 * Production must provide a shared store whose consume operation is atomic
 * across every application instance (for example Redis or a transactional DB).
 */
export function createInMemoryAiRateLimitStore({ maxKeys = 10_000 } = {}) {
  if (!Number.isInteger(maxKeys) || maxKeys < 1 || maxKeys > 100_000) throw new RangeError("AI rate-limit key capacity is invalid.");
  const buckets = new Map();
  return Object.freeze({
    async consume({ actorId, task, limit, windowMs, now }) {
      if (typeof actorId !== "string" || !TASKS.includes(task) ||
          !Number.isInteger(limit) || limit < 1 ||
          !Number.isInteger(windowMs) || windowMs < 1000 ||
          !Number.isSafeInteger(now) || now < 0) throw new TypeError("Invalid AI rate-limit store input.");
      const key = actorId + "\u0000" + task;
      const cutoff = now - windowMs;
      for (const [candidate, timestamps] of buckets) {
        const live = timestamps.filter((timestamp) => timestamp > cutoff);
        if (live.length) buckets.set(candidate, live);
        else buckets.delete(candidate);
      }
      if (buckets.size >= maxKeys && !buckets.has(key)) throw new Error("AI rate-limit store capacity reached.");
      const timestamps = (buckets.get(key) ?? []).filter((timestamp) => timestamp > cutoff);
      if (timestamps.length >= limit) {
        buckets.set(key, timestamps);
        return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000)) };
      }
      timestamps.push(now);
      buckets.set(key, timestamps);
      return { allowed: true, remaining: limit - timestamps.length };
    }
  });
}

export const aiRateLimitConstants = Object.freeze({
  tasks: TASKS,
  defaultLimits: DEFAULT_LIMITS,
  maxWindowMs: MAX_WINDOW_MS
});
