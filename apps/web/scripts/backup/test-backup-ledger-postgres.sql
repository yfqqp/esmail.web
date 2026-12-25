\set ON_ERROR_STOP on
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE TABLE public.backup_snapshot_fixture (id integer PRIMARY KEY, label text NOT NULL);
ALTER TABLE public.backup_snapshot_fixture ENABLE ROW LEVEL SECURITY;
INSERT INTO public.backup_snapshot_fixture (id,label) VALUES (1,'one'),(2,'two');
CREATE VIEW public.backup_snapshot_fixture_view AS SELECT id,label FROM public.backup_snapshot_fixture;
CREATE SEQUENCE public.backup_snapshot_fixture_sequence;

\i apps/web/db/migrations/202612250001_qamariya_backup_runs.sql
ALTER ROLE qamariya_backup_reader WITH PASSWORD 'ci-test-only';

CREATE ROLE qamariya_backup_test LOGIN PASSWORD 'ci-test-only';
GRANT qamariya_backup_recorder TO qamariya_backup_test;

SET ROLE qamariya_backup_test;
INSERT INTO public.qamariya_backup_runs
  (id,kind,status,archive_tag,archive_sha256,archive_bytes,row_counts,schema_name,source_commit,started_at,completed_at,elapsed_ms)
VALUES
  ('ci-recorder','backup','success','qamariya-db-weekly-20261225T123000Z',repeat('a',64),1,'{"backup_snapshot_fixture":2}'::jsonb,'public','local','2026-12-25T12:00:00Z','2026-12-25T12:00:01Z',1000);

DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM public.qamariya_backup_runs;
    RAISE EXCEPTION 'Recorder role unexpectedly read backup history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.qamariya_backup_runs
      (id,kind,status,archive_tag,archive_sha256,archive_bytes,row_counts,schema_name,source_commit,started_at,completed_at,elapsed_ms)
    VALUES
      ('ci-invalid','backup','failed','qamariya-db-weekly-20261225T123001Z',repeat('b',64),1,'{}'::jsonb,'public','local',now(),now(),0);
    RAISE EXCEPTION 'Recorder role unexpectedly inserted a failed run';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.qamariya_backup_runs SET status='failed' WHERE id='ci-recorder';
    RAISE EXCEPTION 'Recorder role unexpectedly updated history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.qamariya_backup_runs WHERE id='ci-recorder';
    RAISE EXCEPTION 'Recorder role unexpectedly deleted history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;

SET ROLE qamariya_backup_reader;
DO $backup_reader_check$
BEGIN
  IF (SELECT count(*) FROM public.qamariya_backup_runs WHERE id='ci-recorder') <> 1 THEN
    RAISE EXCEPTION 'Read-only backup role could not bypass RLS to read the complete ledger';
  END IF;
  IF (SELECT count(*) FROM public.backup_snapshot_fixture) <> 2 THEN
    RAISE EXCEPTION 'Read-only backup role could not count public tables';
  END IF;
  BEGIN
    INSERT INTO public.qamariya_backup_runs
      (id,kind,status,archive_tag,archive_sha256,archive_bytes,row_counts,schema_name,source_commit,started_at,completed_at,elapsed_ms)
    VALUES
      ('ci-reader-write','backup','success','qamariya-db-weekly-20261225T123002Z',repeat('c',64),1,'{}'::jsonb,'public','local',now(),now(),0);
    RAISE EXCEPTION 'Read-only backup role unexpectedly inserted a row';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.qamariya_backup_runs SET status='failed' WHERE id='ci-recorder';
    RAISE EXCEPTION 'Read-only backup role unexpectedly updated history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.qamariya_backup_runs WHERE id='ci-recorder';
    RAISE EXCEPTION 'Read-only backup role unexpectedly deleted history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$backup_reader_check$;
RESET ROLE;

SET ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM public.qamariya_backup_runs;
    RAISE EXCEPTION 'Anonymous role unexpectedly read backup history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;

SET ROLE authenticated;
DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM public.qamariya_backup_runs;
    RAISE EXCEPTION 'Authenticated visitor unexpectedly read backup history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;

SET ROLE service_role;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.qamariya_backup_runs WHERE id='ci-recorder') <> 1 THEN
    RAISE EXCEPTION 'Service role could not read backup history';
  END IF;
  BEGIN
    UPDATE public.qamariya_backup_runs SET status='failed' WHERE id='ci-recorder';
    RAISE EXCEPTION 'Service role unexpectedly updated backup history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.qamariya_backup_runs WHERE id='ci-recorder';
    RAISE EXCEPTION 'Service role unexpectedly deleted backup history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;

DO $$
BEGIN
  BEGIN
    UPDATE public.qamariya_backup_runs SET status='failed' WHERE id='ci-recorder';
    RAISE EXCEPTION 'Backup ledger trigger did not block owner mutation';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
  BEGIN
    DELETE FROM public.qamariya_backup_runs WHERE id='ci-recorder';
    RAISE EXCEPTION 'Backup ledger trigger did not block owner deletion';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
END;
$$;

REVOKE qamariya_backup_recorder FROM qamariya_backup_test;
DROP ROLE qamariya_backup_test;
SELECT 'backup ledger PostgreSQL integration checks passed' AS result;
