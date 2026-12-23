const TASKS = new Set(["draft-content", "translate", "summarize", "seo-metadata"]);
const MAX_LIMIT = 10_000;
const MAX_WINDOW_MS = 86_400_000;

function validateInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("A rate-limit decision is required.");
  if (typeof input.actorId !== "string" || !input.actorId.trim() || input.actorId.length > 200) throw new TypeError("A valid rate-limit actor is required.");
  if (!TASKS.has(input.task)) throw new TypeError("Unsupported AI rate-limit task.");
  if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > MAX_LIMIT) throw new TypeError("Invalid AI rate-limit ceiling.");
  if (!Number.isInteger(input.windowMs) || input.windowMs < 1000 || input.windowMs > MAX_WINDOW_MS) throw new TypeError("Invalid AI rate-limit window.");
  if (!Number.isFinite(input.now) || input.now < 0) throw new TypeError("Invalid AI rate-limit timestamp.");
}

function retryDelay(oldest, now, windowMs) {
  const oldestMs = oldest instanceof Date ? oldest.getTime() : Date.parse(oldest);
  if (!Number.isFinite(oldestMs)) throw new Error("Invalid rate-limit timestamp returned by storage.");
  return Math.max(1, Math.min(Math.ceil(windowMs / 1000), Math.ceil((oldestMs + windowMs - now) / 1000)));
}

/**
 * PostgreSQL-backed atomic sliding-window store.
 * A transaction-scoped advisory lock serializes decisions for one actor/task pair
 * across application instances; the caller must supply an authenticated actor ID.
 */
export function createPostgresAiRateLimitStore(pool) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") {
    throw new TypeError("A PostgreSQL pool with connect() and query() is required.");
  }

  return Object.freeze({
    async consume(input) {
      validateInput(input);
      let client;
      let transactionOpen = false;
      try {
        client = await pool.connect();
        const now = new Date(input.now);
        const windowStart = new Date(input.now - input.windowMs);
        const lockKey = JSON.stringify([input.actorId, input.task]);
        await client.query("BEGIN");
        transactionOpen = true;
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [lockKey]);

        // Expire only this actor/task bucket during the decision transaction.
        await client.query(
          "DELETE FROM qamariya_ai_rate_limit_events WHERE actor_id = $1 AND task = $2 AND consumed_at <= $3",
          [input.actorId, input.task, windowStart]
        );

        const counted = await client.query(
          "SELECT COUNT(*)::int AS event_count, MIN(consumed_at) AS oldest_event FROM qamariya_ai_rate_limit_events WHERE actor_id = $1 AND task = $2 AND consumed_at > $3 AND consumed_at <= $4",
          [input.actorId, input.task, windowStart, now]
        );
        const count = Number(counted.rows?.[0]?.event_count);
        if (!Number.isSafeInteger(count) || count < 0) throw new Error("Invalid rate-limit count returned by storage.");

        if (count >= input.limit) {
          const delay = retryDelay(counted.rows[0].oldest_event, input.now, input.windowMs);
          await client.query("COMMIT");
          transactionOpen = false;
          return Object.freeze({ allowed: false, retryAfterSeconds: delay });
        }

        await client.query(
          "INSERT INTO qamariya_ai_rate_limit_events (actor_id, task, consumed_at) VALUES ($1, $2, $3)",
          [input.actorId, input.task, now]
        );
        await client.query("COMMIT");
        transactionOpen = false;
        return Object.freeze({ allowed: true, remaining: Math.max(0, input.limit - count - 1) });
      } catch {
        if (transactionOpen && client) {
          try { await client.query("ROLLBACK"); } catch {}
        }
        // Never leak SQL, connection strings, or driver details to the caller.
        throw Object.assign(new Error("PostgreSQL AI rate-limit storage is unavailable."), { code: "AI_RATE_LIMIT_STORAGE_FAILED" });
      } finally {
        try { client?.release(); } catch {}
      }
    },

    async pruneExpired({ before, batchSize = 500 } = {}) {
      if (!Number.isFinite(before) || before < 0) throw new TypeError("A valid expiration timestamp is required.");
      if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 5000) throw new RangeError("Prune batch size must be between 1 and 5000.");
      const result = await pool.query(
        "WITH expired AS (SELECT id FROM qamariya_ai_rate_limit_events WHERE consumed_at <= $1 ORDER BY consumed_at ASC LIMIT $2) DELETE FROM qamariya_ai_rate_limit_events AS events USING expired WHERE events.id = expired.id",
        [new Date(before), batchSize]
      );
      return Object.freeze({ deleted: Number(result.rowCount ?? 0) });
    }
  });
}
