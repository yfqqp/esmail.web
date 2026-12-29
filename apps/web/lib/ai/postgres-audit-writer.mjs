const TASKS = new Set(["draft-content", "translate", "summarize", "seo-metadata"]);
const PROVIDERS = new Set(["openai", "anthropic"]);
const LOCALES = new Set(["ar", "en", "ru"]);

export function createPostgresAiAuditWriter(pool) {
  if (!pool || typeof pool.query !== "function") {
    throw new TypeError("A PostgreSQL query-capable pool is required.");
  }
  return Object.freeze({
    async record(event) {
      if (!event || typeof event !== "object" ||
          typeof event.actorId !== "string" || !event.actorId.trim() || event.actorId.length > 200 ||
          !TASKS.has(event.task) || !LOCALES.has(event.locale) ||
          !PROVIDERS.has(event.provider) ||
          typeof event.model !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,119}$/.test(event.model) ||
          typeof event.usedFallback !== "boolean" ||
          !Number.isSafeInteger(event.inputCharacters) || event.inputCharacters < 1 || event.inputCharacters > 30000 ||
          !Number.isSafeInteger(event.outputCharacters) || event.outputCharacters < 1 || event.outputCharacters > 100000) {
        throw new TypeError("AI audit event is invalid.");
      }
      await pool.query(
        `INSERT INTO qamariya_ai_usage_audit
          (actor_id, task, locale, provider, model, used_fallback, input_characters, output_characters)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [event.actorId, event.task, event.locale, event.provider, event.model, event.usedFallback, event.inputCharacters, event.outputCharacters]
      );
    }
  });
}
