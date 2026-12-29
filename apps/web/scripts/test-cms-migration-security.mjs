import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile(new URL("../db/migrations/202612230003_qamariya_security_hardening.sql", import.meta.url), "utf8");
const orderingMigration = await readFile(new URL("../db/migrations/202612290003_qamariya_cms_manual_order.sql", import.meta.url), "utf8");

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


test("manual ordering is initialized from existing content and stored outside document versions", () => {
  assert.match(orderingMigration, /CREATE TABLE IF NOT EXISTS qamariya_cms_content_order/);
  assert.match(orderingMigration, /row_number\(\) OVER \(PARTITION BY content_type ORDER BY updated_at DESC, id ASC\)/);
  assert.match(orderingMigration, /REFERENCES qamariya_cms_documents\(id\) ON DELETE CASCADE/);
  assert.match(orderingMigration, /UNIQUE \(content_type, position\) DEFERRABLE INITIALLY DEFERRED/);
  assert.match(orderingMigration, /CREATE TABLE IF NOT EXISTS qamariya_cms_ordering_audit/);
});

test("ordering tables enforce default-deny RLS and immutable audit history", () => {
  for (const table of ["qamariya_cms_content_order", "qamariya_cms_ordering_audit"]) {
    assert.match(orderingMigration, new RegExp("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY"));
  }
  assert.match(orderingMigration, /REVOKE ALL ON TABLE qamariya_cms_content_order, qamariya_cms_ordering_audit\s+FROM PUBLIC, anon, authenticated/);
  assert.match(orderingMigration, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE qamariya_cms_content_order TO service_role/);
  assert.match(orderingMigration, /GRANT SELECT, INSERT ON TABLE qamariya_cms_ordering_audit TO service_role/);
  assert.match(orderingMigration, /REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_cms_ordering_audit FROM service_role/);
  assert.match(orderingMigration, /BEFORE UPDATE OR DELETE ON qamariya_cms_ordering_audit/);
  assert.match(orderingMigration, /EXECUTE FUNCTION qamariya_reject_cms_ordering_audit_mutation\(\)/);
  assert.doesNotMatch(orderingMigration, /CREATE POLICY/i);
});
