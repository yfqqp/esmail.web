export type AiRateLimitTask = "draft-content" | "translate" | "summarize" | "seo-metadata";
export interface AiRateLimitPolicy { limit: number; windowMs: number }
export interface AiRateLimitStore {
  consume(input: {
    actorId: string;
    task: AiRateLimitTask;
    limit: number;
    windowMs: number;
    now: number;
  }): Promise<{ allowed: boolean; retryAfterSeconds?: number; remaining?: number }>;
}
export class AiRateLimitError extends Error {
  readonly code: "AI_RATE_LIMITED";
  readonly retryAfterSeconds: number;
}
export class AiRateLimitStoreError extends Error {
  readonly code: "AI_RATE_LIMIT_UNAVAILABLE";
}
export function createAiRateLimiter(options: {
  store: AiRateLimitStore;
  limits?: Record<AiRateLimitTask, AiRateLimitPolicy>;
  clock?: () => number;
}): {
  consume(input: { actorId: string; task: AiRateLimitTask }): Promise<{ remaining: number | null }>;
};
/** Process-local test/development store only; not suitable for multi-instance production. */
export function createInMemoryAiRateLimitStore(options?: { maxKeys?: number }): AiRateLimitStore;
export const aiRateLimitConstants: Readonly<{
  tasks: readonly AiRateLimitTask[];
  defaultLimits: Readonly<Record<AiRateLimitTask, Readonly<AiRateLimitPolicy>>>;
  maxWindowMs: number;
}>;
