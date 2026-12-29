-- Default-deny direct client access. The server runtime must use the reviewed service role.
-- No anon/authenticated policies are intentionally created in this migration.

ALTER TABLE qamariya_cms_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE qamariya_cms_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qamariya_cms_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE qamariya_cms_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE qamariya_ai_rate_limit_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  qamariya_cms_documents,
  qamariya_cms_versions,
  qamariya_cms_audit,
  qamariya_cms_idempotency,
  qamariya_ai_rate_limit_events
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  qamariya_cms_documents,
  qamariya_cms_versions,
  qamariya_cms_idempotency,
  qamariya_ai_rate_limit_events
TO service_role;

-- Audit rows are append-only even for the application service role.
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_cms_audit FROM service_role;
GRANT SELECT, INSERT ON TABLE qamariya_cms_audit TO service_role;

GRANT USAGE, SELECT ON SEQUENCE qamariya_ai_rate_limit_events_id_seq TO service_role;

CREATE OR REPLACE FUNCTION qamariya_reject_cms_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'QAMARIYA CMS audit records are immutable'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS qamariya_cms_audit_immutable ON qamariya_cms_audit;
CREATE TRIGGER qamariya_cms_audit_immutable
  BEFORE UPDATE OR DELETE ON qamariya_cms_audit
  FOR EACH ROW
  EXECUTE FUNCTION qamariya_reject_cms_audit_mutation();
