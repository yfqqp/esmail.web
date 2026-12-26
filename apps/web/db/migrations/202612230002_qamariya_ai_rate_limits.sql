CREATE TABLE IF NOT EXISTS qamariya_ai_rate_limit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text NOT NULL CHECK (char_length(actor_id) BETWEEN 1 AND 200),
  task text NOT NULL CHECK (task IN ('draft-content','translate','summarize','seo-metadata')),
  consumed_at timestamptz NOT NULL
);

-- Supports the locked per-actor/task sliding-window count and expiry cleanup.
CREATE INDEX IF NOT EXISTS qamariya_ai_rate_limit_actor_task_time_idx
  ON qamariya_ai_rate_limit_events (actor_id, task, consumed_at DESC);

-- Supports bounded global retention cleanup for inactive actors.
CREATE INDEX IF NOT EXISTS qamariya_ai_rate_limit_expiry_idx
  ON qamariya_ai_rate_limit_events (consumed_at ASC);
