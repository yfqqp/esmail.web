import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile(new URL("../db/migrations/202612230003_qamariya_security_hardening.sql", import.meta.url), "utf8");

test("enables default-deny row-level security on every CMS and AI persistence table", () => {
  for (const table of [
    "qamariya_cms_documents",
    "qamariya_cms_versions",
    "qamariya_cms_audit",
    "qamariya_cms_idempotency",
    "qamariya_ai_rate_limit_events"
  ]) {
    assert.match(migration, new RegExp("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY"));
  }
  assert.match(migration, /FROM PUBLIC, anon, authenticated/);
  assert.doesNotMatch(migration, /CREATE POLICY/i);
});

test("grants application table access only to the server service role", () => {
  assert.match(migration, /TO service_role/);
  assert.match(migration, /GRANT USAGE, SELECT ON SEQUENCE qamariya_ai_rate_limit_events_id_seq TO service_role/);
  assert.match(migration, /REVOKE ALL ON TABLE[\s\S]*FROM PUBLIC, anon, authenticated/);
});

test("keeps CMS audit records append-only at the database boundary", () => {
  assert.match(migration, /REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_cms_audit FROM service_role/);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON qamariya_cms_audit/);
  assert.match(migration, /EXECUTE FUNCTION qamariya_reject_cms_audit_mutation\(\)/);
  assert.match(migration, /ERRCODE = '55000'/);
});
