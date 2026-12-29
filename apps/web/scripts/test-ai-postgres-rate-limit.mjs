import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresAiRateLimitStore } from "../lib/ai/postgres-rate-limit-store.mjs";

function createPool({ count = 0, oldest = null, failAt = null } = {}) {
  const calls = [];
  let released = 0;
  let committed = 0;
  let rolledBack = 0;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (failAt && sql.includes(failAt)) throw new Error("secret database detail");
      if (sql.startsWith("SELECT COUNT")) return { rows: [{ event_count: count, oldest_event: oldest }] };
      if (sql.startsWith("INSERT")) count += 1;
      return { rows: [], rowCount: 0 };
    },
    release() { released += 1; }
  };
  return {
    calls,
    get released() { return released; },
    get committed() { return committed; },
    get rolledBack() { return rolledBack; },
    async connect() {
      return {
        ...client,
        async query(sql, values = []) {
          const result = await client.query(sql, values);
          if (sql === "COMMIT") committed += 1;
          if (sql === "ROLLBACK") rolledBack += 1;
          return result;
        }
      };
    },
    async query(sql, values = []) {
      calls.push({ sql, values });
      return { rowCount: 17 };
    }
  };
}

const input = { actorId: "owner-1", task: "draft-content", limit: 3, windowMs: 60_000, now: 1_800_000_000_000 };

test("creates a transaction-locked cross-instance decision and inserts an allowed event", async () => {
  const pool = createPool({ count: 1 });
  const result = await createPostgresAiRateLimitStore(pool).consume(input);
  assert.deepEqual(result, { allowed: true, remaining: 1 });
  const sql = pool.calls.map((call) => call.sql);
  assert.equal(sql[0], "BEGIN");
  assert.match(sql[1], /pg_advisory_xact_lock/);
  assert.match(sql[2], /DELETE FROM qamariya_ai_rate_limit_events/);
  assert.match(sql[3], /COUNT\(\*\)/);
  assert.match(sql[4], /INSERT INTO qamariya_ai_rate_limit_events/);
  assert.equal(sql[5], "COMMIT");
  assert.equal(pool.released, 1);
});

test("rejects a full window and calculates a bounded retry delay without inserting", async () => {
  const pool = createPool({ count: 3, oldest: new Date(input.now - 20_000) });
  const result = await createPostgresAiRateLimitStore(pool).consume(input);
  assert.deepEqual(result, { allowed: false, retryAfterSeconds: 40 });
  assert.equal(pool.calls.some((call) => call.sql.startsWith("INSERT")), false);
  assert.equal(pool.calls.at(-1).sql, "COMMIT");
});

test("serializes the exact actor/task key and parameterizes every dynamic value", async () => {
  const pool = createPool();
  await createPostgresAiRateLimitStore(pool).consume({ ...input, actorId: "owner'; DROP TABLE users;--" });
  const lock = pool.calls.find((call) => call.sql.includes("pg_advisory_xact_lock"));
  assert.deepEqual(lock.values, [JSON.stringify(["owner'; DROP TABLE users;--", "draft-content"])]);
  assert.ok(pool.calls.filter((call) => call.values.length).every((call) => !call.sql.includes("DROP TABLE")));
});

test("rolls back, releases the client, and returns a sanitized storage error", async () => {
  const pool = createPool({ failAt: "COUNT" });
  await assert.rejects(() => createPostgresAiRateLimitStore(pool).consume(input), (error) => {
    assert.equal(error.code, "AI_RATE_LIMIT_STORAGE_FAILED");
    assert.equal(error.message.includes("secret"), false);
    return true;
  });
  assert.equal(pool.calls.at(-1).sql, "ROLLBACK");
  assert.equal(pool.released, 1);
});

test("sanitizes pool connection failures before any provider can be reached", async () => {
  const pool = { async connect() { throw new Error("postgres://private-password"); }, async query() { return { rowCount: 0 }; } };
  await assert.rejects(() => createPostgresAiRateLimitStore(pool).consume(input), (error) => {
    assert.equal(error.code, "AI_RATE_LIMIT_STORAGE_FAILED");
    assert.equal(error.message.includes("private-password"), false);
    return true;
  });
});

test("validates all caller-controlled store bounds before acquiring a connection", async () => {
  const pool = createPool();
  const store = createPostgresAiRateLimitStore(pool);
  for (const invalid of [
    { ...input, actorId: "" },
    { ...input, actorId: "x".repeat(201) },
    { ...input, task: "admin" },
    { ...input, limit: 0 },
    { ...input, windowMs: 999 },
    { ...input, now: Number.NaN }
  ]) await assert.rejects(() => store.consume(invalid), TypeError);
  assert.equal(pool.calls.length, 0);
  assert.equal(pool.released, 0);
});

test("supports bounded global expiry cleanup without unbounded deletes", async () => {
  const pool = createPool();
  const store = createPostgresAiRateLimitStore(pool);
  assert.deepEqual(await store.pruneExpired({ before: input.now, batchSize: 250 }), { deleted: 17 });
  assert.match(pool.calls[0].sql, /ORDER BY consumed_at ASC LIMIT \$2/);
  assert.deepEqual(pool.calls[0].values, [new Date(input.now), 250]);
  await assert.rejects(() => store.pruneExpired({ before: input.now, batchSize: 5001 }), RangeError);
});
