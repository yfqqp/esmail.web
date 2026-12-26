import type { AiProviderAdapter } from "./generation-service.mjs";
export class AiProviderHttpError extends Error {
  readonly code: "AI_PROVIDER_HTTP_ERROR";
  readonly provider: "openai" | "anthropic";
  readonly status: number;
}
export function createHttpAiProviderAdapters(input?: {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Partial<Record<"openai" | "anthropic", AiProviderAdapter>>;
