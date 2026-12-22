import type { AiGenerationRequest, AiProviderId } from "./provider-registry.mjs";

export class AiGenerationError extends Error {
  readonly code: "AI_GENERATION_FAILED";
  readonly providers: readonly AiProviderId[];
}
export class AiAuditError extends Error {\n  readonly code: "AI_AUDIT_FAILED";\n}\nexport class AiRequestError extends Error {
  readonly code: "AI_INVALID_REQUEST";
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
    authorizer: { resolvePrincipal(): Promise<import("../cms/permissions.mjs").CmsPrincipal | null> };
    adapters: Partial<Record<AiProviderId, AiProviderAdapter>>;
    rateLimiter: { consume(input: { actorId: string; task: string }): Promise<void> };
    audit: { record(event: AiGenerationAuditEvent): Promise<void> };
    timeoutMs?: number;
  });
  generate(input: Omit<AiGenerationRequest, "provider" | "model">, options?: { allowFallback?: boolean }): Promise<{
    text: string;
    provider: AiProviderId;
    model: string;
    usedFallback: boolean;
  }>;
}
