CREATE TABLE IF NOT EXISTS qamariya_backup_runs (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('backup','restore_test')),
  status text NOT NULL CHECK (status IN ('success','failed')),
  archive_tag text NOT NULL CHECK (archive_tag ~ '^qamariya-db-(weekly|monthly)-[0-9]{8}T[0-9]{6}Z
  archive_sha256 text NOT NULL CHECK (archive_sha256 ~ '^[a-f0-9]{64}$'),
  archive_bytes bigint NOT NULL CHECK (archive_bytes > 0),
  row_counts jsonb NOT NULL CHECK (jsonb_typeof(row_counts) = 'object'),
  schema_name text NOT NULL CHECK (schema_name = 'public'),
  source_commit text NOT NULL CHECK (source_commit = 'local' OR source_commit ~ '^[a-f0-9]{40}$'),
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  elapsed_ms bigint NOT NULL CHECK (elapsed_ms >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (completed_at >= started_at)
);
CREATE INDEX IF NOT EXISTS qamariya_backup_runs_history_idx ON qamariya_backup_runs (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS qamariya_backup_runs_archive_idx ON qamariya_backup_runs (archive_tag, kind, created_at DESC);
ALTER TABLE qamariya_backup_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE qamariya_backup_runs FROM PUBLIC, anon, authenticated;
DO $backup_reader$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qamariya_backup_reader') THEN
    CREATE ROLE qamariya_backup_reader LOGIN BYPASSRLS;
  END IF;
END;
$backup_reader$;
ALTER ROLE qamariya_backup_reader LOGIN BYPASSRLS;
GRANT USAGE ON SCHEMA public TO qamariya_backup_reader;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM qamariya_backup_reader;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM qamariya_backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO qamariya_backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO qamariya_backup_reader;
DO $backup_connect$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO qamariya_backup_reader', current_database());
END;
$backup_connect$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qamariya_backup_recorder') THEN
    CREATE ROLE qamariya_backup_recorder NOLOGIN;
  END IF;
END;
$$;
GRANT USAGE ON SCHEMA public TO qamariya_backup_recorder;
GRANT INSERT ON TABLE qamariya_backup_runs TO qamariya_backup_recorder;
CREATE POLICY qamariya_backup_runs_recorder_insert ON qamariya_backup_runs
  FOR INSERT TO qamariya_backup_recorder
  WITH CHECK (status = 'success' AND kind IN ('backup','restore_test') AND schema_name = 'public');
GRANT SELECT, INSERT ON TABLE qamariya_backup_runs TO service_role;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE qamariya_backup_runs FROM qamariya_backup_reader;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_backup_runs FROM qamariya_backup_recorder, service_role;
CREATE OR REPLACE FUNCTION qamariya_reject_backup_run_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$ BEGIN
  RAISE EXCEPTION 'QAMARIYA backup run records are immutable' USING ERRCODE = '55000';
END; $$;
DROP TRIGGER IF EXISTS qamariya_backup_runs_immutable ON qamariya_backup_runs;
CREATE TRIGGER qamariya_backup_runs_immutable BEFORE UPDATE OR DELETE ON qamariya_backup_runs
FOR EACH ROW EXECUTE FUNCTION qamariya_reject_backup_run_mutation();
),
  archive_sha256 text NOT NULL CHECK (archive_sha256 ~ '^[a-f0-9]{64}$'),
  archive_bytes bigint NOT NULL CHECK (archive_bytes > 0),
  schema_name text NOT NULL CHECK (schema_name = 'public'),
  source_commit text NOT NULL CHECK (source_commit = 'local' OR source_commit ~ '^[a-f0-9]{40}$'),
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  elapsed_ms bigint NOT NULL CHECK (elapsed_ms >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (completed_at >= started_at)
);
CREATE INDEX IF NOT EXISTS qamariya_backup_runs_history_idx ON qamariya_backup_runs (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS qamariya_backup_runs_archive_idx ON qamariya_backup_runs (archive_tag, kind, created_at DESC);
ALTER TABLE qamariya_backup_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE qamariya_backup_runs FROM PUBLIC, anon, authenticated;
DO $backup_reader$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qamariya_backup_reader') THEN
    CREATE ROLE qamariya_backup_reader LOGIN BYPASSRLS;
  END IF;
END;
$backup_reader$;
ALTER ROLE qamariya_backup_reader LOGIN BYPASSRLS;
GRANT USAGE ON SCHEMA public TO qamariya_backup_reader;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM qamariya_backup_reader;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM qamariya_backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO qamariya_backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO qamariya_backup_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO qamariya_backup_reader;
DO $backup_connect$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO qamariya_backup_reader', current_database());
END;
$backup_connect$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'qamariya_backup_recorder') THEN
    CREATE ROLE qamariya_backup_recorder NOLOGIN;
  END IF;
END;
$$;
GRANT USAGE ON SCHEMA public TO qamariya_backup_recorder;
GRANT INSERT ON TABLE qamariya_backup_runs TO qamariya_backup_recorder;
CREATE POLICY qamariya_backup_runs_recorder_insert ON qamariya_backup_runs
  FOR INSERT TO qamariya_backup_recorder
  WITH CHECK (status = 'success' AND kind IN ('backup','restore_test') AND schema_name = 'public');
GRANT SELECT, INSERT ON TABLE qamariya_backup_runs TO service_role;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE qamariya_backup_runs FROM qamariya_backup_reader;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE qamariya_backup_runs FROM qamariya_backup_recorder, service_role;
CREATE OR REPLACE FUNCTION qamariya_reject_backup_run_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public
AS $$ BEGIN
  RAISE EXCEPTION 'QAMARIYA backup run records are immutable' USING ERRCODE = '55000';
END; $$;
DROP TRIGGER IF EXISTS qamariya_backup_runs_immutable ON qamariya_backup_runs;
CREATE TRIGGER qamariya_backup_runs_immutable BEFORE UPDATE OR DELETE ON qamariya_backup_runs
FOR EACH ROW EXECUTE FUNCTION qamariya_reject_backup_run_mutation();
