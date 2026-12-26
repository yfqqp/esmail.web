import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const mediaSql = await readFile(new URL("../db/migrations/202612230005_qamariya_media_library.sql", import.meta.url), "utf8");
const rateLimitSql = await readFile(new URL("../db/migrations/202612230006_qamariya_media_rate_limits.sql", import.meta.url), "utf8");

test("media tables enforce default-deny RLS and server-only grants", () => {
  for (const table of ["qamariya_media_upload_intents", "qamariya_media_assets", "qamariya_media_audit"]) {
    assert.match(mediaSql, new RegExp("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY", "i"));
  }
  assert.match(mediaSql, /REVOKE ALL ON qamariya_media_upload_intents,qamariya_media_assets,qamariya_media_audit FROM PUBLIC,anon,authenticated/i);
});

test("media audit is append-only", () => {
  assert.match(mediaSql, /REVOKE UPDATE,DELETE,TRUNCATE ON qamariya_media_audit FROM service_role/i);
  assert.match(mediaSql, /BEFORE UPDATE OR DELETE ON qamariya_media_audit/i);
});

test("upload intents enforce bounded size, expiry and verified-state consistency", () => {
  assert.match(mediaSql, /size_bytes BETWEEN 1 AND 12582912/i);
  assert.match(mediaSql, /CHECK\(expires_at>created_at\)/i);
  assert.match(mediaSql, /status='verified' AND verified_at IS NOT NULL AND asset IS NOT NULL/i);
});

test("media rate-limit migration is server-only and indexed for actor/resource windows", () => {
  assert.match(rateLimitSql, /CREATE TABLE IF NOT EXISTS qamariya_media_rate_limit_events/i);
  assert.match(rateLimitSql, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(rateLimitSql, /REVOKE ALL ON qamariya_media_rate_limit_events FROM PUBLIC,anon,authenticated/i);
  assert.match(rateLimitSql, /GRANT SELECT,INSERT,DELETE ON qamariya_media_rate_limit_events TO service_role/i);
  assert.match(rateLimitSql, /actor_id,resource,consumed_at DESC/i);
});
