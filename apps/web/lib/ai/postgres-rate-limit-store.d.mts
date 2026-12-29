import type { AiRateLimitStore } from "./ai-rate-limiter.mjs";

export interface PostgresAiRateLimitStore extends AiRateLimitStore {
  /** Deletes at most batchSize expired events; schedule this as bounded maintenance. */
  pruneExpired(input: { before: number; batchSize?: number }): Promise<{ deleted: number }>;
}

/** Creates an atomic, cross-instance sliding-window store. No connection is opened until a method is called. */
export function createPostgresAiRateLimitStore(pool: {
  connect(): Promise<{
    query(sql: string, values?: unknown[]): Promise<{ rows?: Array<Record<string, unknown>>; rowCount?: number | null }>;
    release(): void;
  }>;
  query(sql: string, values?: unknown[]): Promise<{ rowCount?: number | null }>;
}): PostgresAiRateLimitStore;
