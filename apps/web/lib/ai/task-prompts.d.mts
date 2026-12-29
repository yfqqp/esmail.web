import type { AiLocale, AiTask } from "./provider-registry.mjs";
export interface AiTaskPromptRequest {
  locale: AiLocale;
  task: AiTask;
  input: string;
}
export interface AiTaskMessages {
  system: string;
  user: string;
}
export function buildAiTaskMessages(request: AiTaskPromptRequest): Readonly<AiTaskMessages>;
export const aiTaskPromptPolicy: Readonly<{
  locales: readonly AiLocale[];
  tasks: readonly AiTask[];
  maxInputCharacters: number;
}>;
