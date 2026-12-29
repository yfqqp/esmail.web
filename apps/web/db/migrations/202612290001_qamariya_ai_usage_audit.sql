CREATE TABLE IF NOT EXISTS qamariya_ai_usage_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text NOT NULL CHECK (char_length(actor_id) BETWEEN 1 AND 200),
  task text NOT NULL CHECK (task IN ('draft-content','translate','summarize','seo-metadata')),
  locale text NOT NULL CHECK (locale IN ('ar','en','ru')),
  provider text NOT NULL CHECK (provider IN ('openai','anthropic')),
  model text NOT NULL CHECK (char_length(model) BETWEEN 2 AND 120),
  used_fallback boolean NOT NULL DEFAULT false,
  input_characters integer NOT NULL CHECK (input_characters BETWEEN 1 AND 30000),
  output_characters integer NOT NULL CHECK (output_characters BETWEEN 1 AND 100000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS qamariya_ai_usage_audit_actor_time_idx
  ON qamariya_ai_usage_audit (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS qamariya_ai_usage_audit_task_time_idx
  ON qamariya_ai_usage_audit (task, created_at DESC);

ALTER TABLE qamariya_ai_usage_audit ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION qamariya_reject_ai_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'AI usage audit records are immutable';
END;
$$;

DROP TRIGGER IF EXISTS qamariya_ai_usage_audit_immutable ON qamariya_ai_usage_audit;
CREATE TRIGGER qamariya_ai_usage_audit_immutable
  BEFORE UPDATE OR DELETE ON qamariya_ai_usage_audit
  FOR EACH ROW EXECUTE FUNCTION qamariya_reject_ai_audit_mutation();
