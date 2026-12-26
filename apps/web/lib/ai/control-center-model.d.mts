export type AiControlTaskId = "draft-content" | "translate" | "summarize" | "seo-metadata";
export interface AiControlProviderSnapshot {
  id: "openai" | "anthropic";
  company: string;
  label: string;
  model: string | null;
  configured: boolean;
  keyPresent: boolean;
  modelValid: boolean;
  capabilities: readonly string[];
}
export interface AiControlSnapshot {
  providers: readonly AiControlProviderSnapshot[];
  routing: { primary: string | null; fallback: string | null; ready: boolean; fallbackReady: boolean; crossCompanyFallback: boolean };
}
export interface AiControlDraft {
  primary: "openai" | "anthropic";
  fallback: "openai" | "anthropic";
  tasks: Record<AiControlTaskId, { enabled: boolean; maxOutputTokens: number }>;
}
export const AI_CONTROL_TASKS: readonly { id: AiControlTaskId; label: string; locales: readonly string[]; defaultEnabled: boolean }[];
export function createAiControlDraft(snapshot: AiControlSnapshot): AiControlDraft;
export function validateAiControlDraft(draft: AiControlDraft, snapshot: AiControlSnapshot): Readonly<AiControlDraft>;
