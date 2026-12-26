CREATE TABLE IF NOT EXISTS qamariya_social_links (
  id text PRIMARY KEY,
  platform text NOT NULL CHECK (platform IN ('github','instagram','linkedin','telegram','youtube','x','tiktok','website','other')),
  display_name text NOT NULL CHECK (length(display_name) BETWEEN 1 AND 80),
  username text NOT NULL CHECK (length(username) BETWEEN 1 AND 120),
  url text NOT NULL CHECK (url ~ '^https://[^[:space:]]+$'),
  is_visible boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 10000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL
);
CREATE INDEX IF NOT EXISTS qamariya_social_links_public_order_idx
  ON qamariya_social_links (sort_order ASC, updated_at DESC) WHERE is_visible = true;
ALTER TABLE qamariya_social_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE qamariya_social_links FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE qamariya_social_links TO qamariya_app;
CREATE POLICY qamariya_social_links_server_access
  ON qamariya_social_links FOR ALL TO qamariya_app
  USING (true) WITH CHECK (true);
