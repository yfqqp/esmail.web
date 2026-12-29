export type AiProviderId = "openai" | "anthropic";
export type AiTaskId = "draft-content" | "translate" | "summarize" | "seo-metadata";

export interface AiProviderSettings {
  model: string;
  encryptedKey: string;
}

export interface AiTaskSettings {
  enabled: boolean;
  maxOutputTokens: number;
}

export interface AiSettings {
  version: 1;
  providers: Record<AiProviderId, AiProviderSettings>;
  primary: AiProviderId;
  fallback: AiProviderId;
  tasks: Record<AiTaskId, AiTaskSettings>;
}

export interface AiProviderSettingsPatch {
  model?: string;
  apiKey?: string;
  clearKey?: boolean;
}

export interface AiSettingsInput {
  providers: Partial<Record<AiProviderId, AiProviderSettingsPatch>>;
  primary?: AiProviderId;
  fallback?: AiProviderId;
  tasks?: Record<AiTaskId, AiTaskSettings>;
}

export interface SanitizedAiProviderSettings {
  id: AiProviderId;
  model: string | null;
  keyPresent: boolean;
  configured: boolean;
}

export interface SanitizedAiSettings {
  version: 1;
  providers: Record<AiProviderId, SanitizedAiProviderSettings>;
  primary: AiProviderId;
  fallback: AiProviderId;
  tasks: Record<AiTaskId, AiTaskSettings>;
}

export function readAiSettings(): Promise<AiSettings>;
export function writeAiSettings(input: unknown): Promise<AiSettings>;
export function sanitizeAiSettings(settings: AiSettings): SanitizedAiSettings;
export function getAiProviderSecrets(settings: AiSettings): Record<AiProviderId, string>;
