-- The Next.js server connects as qamariya_app, not service_role.
-- Keep these tables inaccessible to browser roles while granting the trusted
-- server role the exact row-level policies required for CMS writes.
ALTER TABLE qamariya_cms_content_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE qamariya_cms_ordering_audit ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE qamariya_cms_content_order, qamariya_cms_ordering_audit
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE qamariya_cms_content_order TO qamariya_app;
GRANT SELECT, INSERT ON TABLE qamariya_cms_ordering_audit TO qamariya_app;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_cms_ordering_audit FROM qamariya_app;

DROP POLICY IF EXISTS qamariya_app_cms_content_order ON qamariya_cms_content_order;
CREATE POLICY qamariya_app_cms_content_order
  ON qamariya_cms_content_order
  FOR ALL TO qamariya_app
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS qamariya_app_cms_ordering_audit_select ON qamariya_cms_ordering_audit;
CREATE POLICY qamariya_app_cms_ordering_audit_select
  ON qamariya_cms_ordering_audit
  FOR SELECT TO qamariya_app
  USING (true);

DROP POLICY IF EXISTS qamariya_app_cms_ordering_audit_insert ON qamariya_cms_ordering_audit;
CREATE POLICY qamariya_app_cms_ordering_audit_insert
  ON qamariya_cms_ordering_audit
  FOR INSERT TO qamariya_app
  WITH CHECK (true);
