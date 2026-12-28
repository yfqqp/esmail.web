import type { AiGenerationAuditEvent } from "./generation-service.mjs";
export interface PostgresAiAuditPool {
  query(sql: string, values?: unknown[]): Promise<{ rowCount?: number | null }>;
}
export function createPostgresAiAuditWriter(pool: PostgresAiAuditPool): Readonly<{
  record(event: AiGenerationAuditEvent): Promise<void>;
}>;
