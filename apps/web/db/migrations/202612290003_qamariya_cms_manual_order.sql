-- Persistent editorial ordering is separate from document versions and content updates.
CREATE TABLE IF NOT EXISTS qamariya_cms_content_order (
  resource_id text PRIMARY KEY REFERENCES qamariya_cms_documents(id) ON DELETE CASCADE,
  content_type text NOT NULL CHECK (content_type IN ('page','project','experience','achievement','article')),
  position integer NOT NULL CHECK (position >= 0),
  updated_at timestamptz NOT NULL,
  updated_by text NOT NULL,
  CONSTRAINT qamariya_cms_content_order_type_position_unique
    UNIQUE (content_type, position) DEFERRABLE INITIALLY DEFERRED
);

INSERT INTO qamariya_cms_content_order (resource_id, content_type, position, updated_at, updated_by)
SELECT id, content_type,
       (row_number() OVER (PARTITION BY content_type ORDER BY updated_at DESC, id ASC) - 1)::integer,
       updated_at, updated_by
FROM qamariya_cms_documents
ON CONFLICT (resource_id) DO NOTHING;

CREATE INDEX IF NOT EXISTS qamariya_cms_content_order_lookup_idx
  ON qamariya_cms_content_order (content_type, position, resource_id);

CREATE TABLE IF NOT EXISTS qamariya_cms_ordering_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('project','article')),
  ordered_ids jsonb NOT NULL CHECK (jsonb_typeof(ordered_ids) = 'array'),
  occurred_at timestamptz NOT NULL,
  request_id text NOT NULL,
  CONSTRAINT qamariya_cms_ordering_audit_actor_request_unique UNIQUE (actor_id, request_id)
);
CREATE INDEX IF NOT EXISTS qamariya_cms_ordering_audit_time_idx
  ON qamariya_cms_ordering_audit (occurred_at DESC, id DESC);

-- Match the existing server-only, default-deny CMS persistence policy.
ALTER TABLE qamariya_cms_content_order ENABLE ROW LEVEL SECURITY;
ALTER TABLE qamariya_cms_ordering_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE qamariya_cms_content_order, qamariya_cms_ordering_audit
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE qamariya_cms_content_order TO service_role;
GRANT SELECT, INSERT ON TABLE qamariya_cms_ordering_audit TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_cms_ordering_audit FROM service_role;

CREATE OR REPLACE FUNCTION qamariya_reject_cms_ordering_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'QAMARIYA CMS ordering audit records are immutable'
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS qamariya_cms_ordering_audit_immutable ON qamariya_cms_ordering_audit;
CREATE TRIGGER qamariya_cms_ordering_audit_immutable
  BEFORE UPDATE OR DELETE ON qamariya_cms_ordering_audit
  FOR EACH ROW
  EXECUTE FUNCTION qamariya_reject_cms_ordering_audit_mutation();
