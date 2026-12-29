export function createPostgresAiAuditReader(pool) {
  if (!pool || typeof pool.query !== "function") {
    throw new TypeError("A PostgreSQL query-capable pool is required.");
  }
  return Object.freeze({
    async listRecent({ limit = 50, beforeId = null } = {}) {
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("AI audit page size must be between 1 and 100.");
      }
      if (beforeId !== null && (!Number.isSafeInteger(beforeId) || beforeId < 1)) {
        throw new TypeError("AI audit cursor is invalid.");
      }
      const result = await pool.query(
        `SELECT id, actor_id, task, locale, provider, model, used_fallback,
                input_characters, output_characters, created_at
           FROM qamariya_ai_usage_audit
          WHERE ($1::bigint IS NULL OR id < $1)
          ORDER BY id DESC
          LIMIT $2`,
        [beforeId, limit + 1]
      );
      const rows = result.rows ?? [];
      const hasMore = rows.length > limit;
      const page = rows.slice(0, limit).map(row => ({
        id: String(row.id),
        actorId: String(row.actor_id),
        task: row.task,
        locale: row.locale,
        provider: row.provider,
        model: row.model,
        usedFallback: row.used_fallback === true,
        inputCharacters: Number(row.input_characters),
        outputCharacters: Number(row.output_characters),
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
      }));
      return Object.freeze({ items: page, nextCursor: hasMore ? page.at(-1)?.id ?? null : null });
    }
  });
}
