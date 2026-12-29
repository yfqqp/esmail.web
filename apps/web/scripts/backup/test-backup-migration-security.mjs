import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const sql=await readFile(new URL("../../db/migrations/202612250001_qamariya_backup_runs.sql",import.meta.url),"utf8");
test("backup ledger is default-deny and only the recorder role can append",()=>{
  assert.match(sql,/ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql,/archive_tag text NOT NULL CHECK \(archive_tag ~ '\^qamariya-db-\(weekly\|monthly\)-\[0-9\]\{8\}T\[0-9\]\{6\}Z\$'\)/i);
  assert.match(sql,/row_counts jsonb NOT NULL CHECK \(jsonb_typeof\(row_counts\) = 'object'\)/i);
  assert.match(sql,/CREATE ROLE qamariya_backup_reader LOGIN BYPASSRLS/i);
  assert.match(sql,/REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM qamariya_backup_reader/i);
  assert.match(sql,/ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM qamariya_backup_reader/i);
  assert.match(sql,/GRANT SELECT ON ALL TABLES IN SCHEMA public TO qamariya_backup_reader/i);
  assert.match(sql,/ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO qamariya_backup_reader/i);
  assert.match(sql,/REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE qamariya_backup_runs FROM qamariya_backup_reader/i);
  assert.match(sql,/REVOKE ALL ON TABLE qamariya_backup_runs FROM PUBLIC, anon, authenticated/i);
  assert.match(sql,/CREATE ROLE qamariya_backup_recorder NOLOGIN/i);
  assert.match(sql,/GRANT INSERT ON TABLE qamariya_backup_runs TO qamariya_backup_recorder/i);
  assert.match(sql,/FOR INSERT TO qamariya_backup_recorder[^]*WITH CHECK/i);
  assert.doesNotMatch(sql,/GRANT\s+SELECT\s*,\s*INSERT\s+ON TABLE qamariya_backup_runs TO qamariya_backup_recorder/i);
});
test("backup history is append-only",()=>{
  assert.match(sql,/REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_backup_runs FROM qamariya_backup_recorder, service_role/i);
  assert.match(sql,/BEFORE UPDATE OR DELETE ON qamariya_backup_runs/i);
});
