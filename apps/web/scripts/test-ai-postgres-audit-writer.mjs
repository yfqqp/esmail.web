import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresAiAuditWriter } from "../lib/ai/postgres-audit-writer.mjs";

const valid = {
  actorId: "owner-123",
  task: "draft-content",
  locale: "ar",
  provider: "openai",
  model: "gpt-4.1-mini",
  usedFallback: false,
  inputCharacters: 120,
  outputCharacters: 450
};

test("writes only bounded AI usage metadata to the immutable audit table", async () => {
  const calls = [];
  const writer = createPostgresAiAuditWriter({
    async query(sql, values) { calls.push({ sql, values }); return { rowCount: 1 }; }
  });
  await writer.record(valid);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /INSERT INTO qamariya_ai_usage_audit/);
  assert.deepEqual(calls[0].values, ["owner-123", "draft-content", "ar", "openai", "gpt-4.1-mini", false, 120, 450]);
  assert.equal(calls[0].sql.includes("source material"), false);
});

test("rejects invalid metadata before touching PostgreSQL", async () => {
  let called = false;
  const writer = createPostgresAiAuditWriter({ async query() { called = true; } });
  for (const patch of [
    { actorId: "" },
    { task: "unknown" },
    { locale: "fr" },
    { provider: "untrusted" },
    { model: "bad model" },
    { usedFallback: 1 },
    { inputCharacters: 0 },
    { outputCharacters: 100001 }
  ]) {
    await assert.rejects(writer.record({ ...valid, ...patch }), TypeError);
  }
  assert.equal(called, false);
});

test("requires a query-capable PostgreSQL pool", () => {
  assert.throws(() => createPostgresAiAuditWriter({}), TypeError);
});
