export type AiTaskId = "draft-content" | "translate" | "summarize" | "seo-metadata";
export interface AiTaskPolicy { enabled: boolean; maxOutputTokens: number }
export interface AiTaskPolicyReader {
  resolvePolicy(input: { actorId: string; task: AiTaskId }): Promise<AiTaskPolicy>;
}
export class AiTaskPolicyConfigurationError extends Error { code: "AI_TASK_POLICY_CONFIGURATION_INVALID"; }
export function createEnvironmentAiTaskPolicy(options?: { env?: Record<string, string | undefined> }): AiTaskPolicyReader;
export const aiTaskPolicyConstants: Readonly<{
  tasks: readonly AiTaskId[];
  defaultMaxOutputTokens: number;
  maxPolicyBytes: number;
}>;
