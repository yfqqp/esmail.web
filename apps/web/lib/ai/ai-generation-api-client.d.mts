export type AiGenerationTask = "draft-content" | "translate" | "summarize" | "seo-metadata";
export type AiGenerationLocale = "ar" | "en" | "ru";
export interface AiGenerationResult { text: string; provider: string; model: string; usedFallback: boolean; requestId: string | null; }
export class AiGenerationApiError extends Error { status: number; code: string; requestId: string | null; retryAfter: string | null; }
export class AiGenerationApiClient {
  constructor(options: { fetchImpl?: typeof fetch; getCsrfToken: () => string | null | Promise<string | null>; requestIdFactory?: () => string; endpoint?: string; });
  generate(input: { locale: AiGenerationLocale; task: AiGenerationTask; input: string; maxOutputTokens?: number; signal?: AbortSignal; }): Promise<AiGenerationResult>;
}
