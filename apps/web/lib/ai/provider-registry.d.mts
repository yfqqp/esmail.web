export type AiProviderId = "openai" | "anthropic";
export type AiLocale = "ar" | "en" | "ru";
export type AiTask = "draft-content" | "translate" | "summarize" | "seo-metadata";
export interface AiProviderStatus {
  id: AiProviderId;
  company: string;
  label: string;
  model: string | null;
  configured: boolean;
  keyPresent: boolean;
  modelValid: boolean;
  capabilities: readonly string[];
}
export interface AiGenerationRequest {
  provider: AiProviderId;
  model: string;
  locale: AiLocale;
  task: AiTask;
  input: string;
  maxOutputTokens?: number;
}
export function getAiProviderRegistry(env?: Record<string, string | undefined>): readonly {
  id: AiProviderId;
  company: string;
  label: string;
  endpoint: string;
  model: string | null;
  configured: boolean;
  keyPresent: boolean;
  modelValid: boolean;
  capabilities: readonly string[];
}[];
export function getAiProviderStatus(env?: Record<string, string | undefined>): AiProviderStatus[];
export function resolveAiRoutingPolicy(env?: Record<string, string | undefined>): {
  primary: AiProviderId | null;
  fallback: AiProviderId | null;
  ready: boolean;
  fallbackReady: boolean;
  crossCompanyFallback: boolean;
};
export function validateAiGenerationRequest(input: AiGenerationRequest, env?: Record<string, string | undefined>): Readonly<Required<AiGenerationRequest>>;
export const aiProviderConstants: {
  readonly providerIds: readonly AiProviderId[];
  readonly locales: readonly AiLocale[];
  readonly tasks: readonly AiTask[];
  readonly maxInputCharacters: number;
  readonly maxOutputTokens: number;
};
