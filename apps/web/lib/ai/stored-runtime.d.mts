import type { PostgresAiRuntimeOptions } from "./postgres-runtime.mjs";

export interface StoredAiRuntimeInfrastructure extends Omit<PostgresAiRuntimeOptions, "env" | "adapters" | "taskPolicy"> {}
export interface StoredAiRuntimeResolverOptions {
  getInfrastructure(input: { request: Request }): StoredAiRuntimeInfrastructure | Promise<StoredAiRuntimeInfrastructure>;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}
export function createStoredAiRuntimeResolver(
  options: StoredAiRuntimeResolverOptions
): (request: Request) => Promise<{ POST(request: Request): Promise<Response>; handle(request: Request): Promise<Response> } | null>;
