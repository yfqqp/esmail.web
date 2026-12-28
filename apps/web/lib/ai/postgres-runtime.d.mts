import type { AiRateLimitPolicy, AiRateLimitTask } from "./ai-rate-limiter.mjs";
import type { AiProviderAdapter, AiGenerationAuditEvent, AiGenerationService } from "./generation-service.mjs";
import type { AiProviderId } from "./provider-registry.mjs";
import type { PostgresAiRateLimitStore } from "./postgres-rate-limit-store.mjs";
export interface PostgresAiRuntimeOptions {
  pool: {
    connect(): Promise<{ query(sql: string, values?: unknown[]): Promise<{ rows?: Array<Record<string, unknown>>; rowCount?: number | null }>; release(): void }>;
    query(sql: string, values?: unknown[]): Promise<{ rowCount?: number | null }>;
  };
  env?: Record<string, string | undefined>;
  authorizer: { resolvePrincipal(input: { request?: Request }): Promise<import("../cms/permissions.mjs").CmsPrincipal | null> };
  adapters: Partial<Record<AiProviderId, AiProviderAdapter>>;
  audit: { record(event: AiGenerationAuditEvent): Promise<void> };
  verifyRequest: (request: Request) => boolean | Promise<boolean>;
  taskPolicy?: { resolvePolicy(input: { actorId: string; task: string }): Promise<{ enabled: boolean; maxOutputTokens: number }> };
  limits?: Record<AiRateLimitTask, AiRateLimitPolicy>;
  clock?: () => number;
  timeoutMs?: number;
  maxBodyBytes?: number;
}
export function createPostgresAiRuntime(options: PostgresAiRuntimeOptions): Readonly<{
  handler: { POST(request: Request): Promise<Response>; handle(request: Request): Promise<Response> };
  service: AiGenerationService;
  rateLimiter: ReturnType<typeof import("./ai-rate-limiter.mjs").createAiRateLimiter>;
  rateLimitStore: PostgresAiRateLimitStore;
}>;
