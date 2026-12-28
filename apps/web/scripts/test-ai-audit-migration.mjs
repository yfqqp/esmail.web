import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../db/migrations/202612290001_qamariya_ai_usage_audit.sql", import.meta.url), "utf8");

test("AI usage audit migration enables RLS and constrains metadata", () => {
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /actor_id text NOT NULL/);
  assert.match(migration, /task IN \('draft-content','translate','summarize','seo-metadata'\)/);
  assert.match(migration, /provider IN \('openai','anthropic'\)/);
  assert.match(migration, /input_characters integer NOT NULL CHECK/);
  assert.match(migration, /output_characters integer NOT NULL CHECK/);
  assert.doesNotMatch(migration, /prompt_text|response_text|api_key|secret/i);
});

test("AI usage audit migration rejects update and delete mutations", () => {
  assert.match(migration, /BEFORE UPDATE OR DELETE ON qamariya_ai_usage_audit/);
  assert.match(migration, /RAISE EXCEPTION 'AI usage audit records are immutable'/);
});
