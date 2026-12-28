import test from "node:test";
import assert from "node:assert/strict";
import { createPostgresAiAuditReader } from "../lib/ai/postgres-audit-reader.mjs";

test("returns bounded metadata and a cursor without exposing prompt content", async () => {
  let query;
  const reader = createPostgresAiAuditReader({
    async query(sql, values) {
      query = { sql, values };
      return { rows: [
        { id: 9, actor_id: "owner", task: "translate", locale: "ar", provider: "anthropic", model: "claude-sonnet-4-5", used_fallback: true, input_characters: 20, output_characters: 30, created_at: new Date("2026-12-29T10:00:00Z") },
        { id: 8, actor_id: "owner", task: "summarize", locale: "en", provider: "openai", model: "gpt-4.1-mini", used_fallback: false, input_characters: 40, output_characters: 50, created_at: "2026-12-28T10:00:00Z" },
        { id: 7, actor_id: "owner", task: "draft-content", locale: "ru", provider: "openai", model: "gpt-4.1-mini", used_fallback: false, input_characters: 60, output_characters: 70, created_at: "2026-12-27T10:00:00Z" }
      ] };
    }
  });
  const page = await reader.listRecent({ limit: 2 });
  assert.equal(page.items.length, 2);
  assert.equal(page.nextCursor, "8");
  assert.equal(page.items[0].usedFallback, true);
  assert.equal(page.items[0].createdAt, "2026-12-29T10:00:00.000Z");
  assert.deepEqual(query.values, [null, 3]);
  assert.match(query.sql, /ORDER BY id DESC/);
  assert.equal(JSON.stringify(page).includes("prompt"), false);
});

test("validates page size and cursor before querying", async () => {
  let called = false;
  const reader = createPostgresAiAuditReader({ async query() { called = true; return { rows: [] }; } });
  await assert.rejects(reader.listRecent({ limit: 101 }), RangeError);
  await assert.rejects(reader.listRecent({ beforeId: 0 }), TypeError);
  assert.equal(called, false);
});

test("requires a query-capable pool", () => {
  assert.throws(() => createPostgresAiAuditReader(null), TypeError);
});
