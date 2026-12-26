import type { AiGenerationRequest, AiProviderId } from "./provider-registry.mjs";

export class AiGenerationError extends Error {
  readonly code: "AI_GENERATION_FAILED";
  readonly providers: readonly AiProviderId[];
}
export class AiAuditError extends Error {
  readonly code: "AI_AUDIT_FAILED";
}
export class AiRequestError extends Error {
  readonly code: "AI_INVALID_REQUEST";
}
export class AiTaskPolicyError extends Error {
  readonly code: "AI_TASK_POLICY_UNAVAILABLE";
}
export class AiTaskDisabledError extends Error {
  readonly code: "AI_TASK_DISABLED";
}
export interface AiProviderAdapter {
  generate(input: {
    model: string;
    system: string;
    user: string;
    maxOutputTokens: number;
    signal: AbortSignal;
  }): Promise<string | { text: string }>;
}
export interface AiGenerationAuditEvent {
  actorId: string;
  task: AiGenerationRequest["task"];
  locale: AiGenerationRequest["locale"];
  provider: AiProviderId;
  model: string;
  usedFallback: boolean;
  inputCharacters: number;
  outputCharacters: number;
}
export class AiGenerationService {
  constructor(input: {
    env?: Record<string, string | undefined>;
    authorizer: { resolvePrincipal(input: { request?: Request }): Promise<import("../cms/permissions.mjs").CmsPrincipal | null> };
    adapters: Partial<Record<AiProviderId, AiProviderAdapter>>;
    rateLimiter: { consume(input: { actorId: string; task: string }): Promise<void> };
    audit: { record(event: AiGenerationAuditEvent): Promise<void> };
    taskPolicy: {
      resolvePolicy(input: { actorId: string; task: AiGenerationRequest["task"] }): Promise<{ enabled: boolean; maxOutputTokens: number } | null>;
    };
    timeoutMs?: number;
  });
  generate(input: Omit<AiGenerationRequest, "provider" | "model">, options?: { allowFallback?: boolean; httpRequest?: Request }): Promise<{
    text: string;
    provider: AiProviderId;
    model: string;
    usedFallback: boolean;
  }>;
}
