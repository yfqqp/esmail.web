export interface AiAuditReaderPool {
  query(sql: string, values?: unknown[]): Promise<{ rows?: Array<Record<string, unknown>> }>;
}
export interface AiAuditPage {
  items: Array<{
    id: string; actorId: string; task: string; locale: string; provider: string;
    model: string; usedFallback: boolean; inputCharacters: number;
    outputCharacters: number; createdAt: string;
  }>;
  nextCursor: string | null;
}
export function createPostgresAiAuditReader(pool: AiAuditReaderPool): Readonly<{
  listRecent(input?: { limit?: number; beforeId?: number | null }): Promise<AiAuditPage>;
}>;
