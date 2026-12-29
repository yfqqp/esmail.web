CREATE TABLE IF NOT EXISTS qamariya_cms_documents (
  id text PRIMARY KEY,
  content_type text NOT NULL CHECK (content_type IN ('page','project','experience','achievement','article')),
  slug text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','review','published','archived')),
  version integer NOT NULL CHECK (version > 0),
  document jsonb NOT NULL,
  updated_at timestamptz NOT NULL,
  updated_by text NOT NULL,
  published_at timestamptz,
  CONSTRAINT qamariya_cms_documents_type_slug_unique UNIQUE (content_type, slug)
);

CREATE INDEX IF NOT EXISTS qamariya_cms_documents_status_updated_idx
  ON qamariya_cms_documents (status, updated_at DESC, id ASC);
CREATE INDEX IF NOT EXISTS qamariya_cms_documents_published_lookup_idx
  ON qamariya_cms_documents (content_type, slug) WHERE status = 'published';

CREATE TABLE IF NOT EXISTS qamariya_cms_versions (
  id text PRIMARY KEY,
  resource_id text NOT NULL REFERENCES qamariya_cms_documents(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  created_by text NOT NULL,
  CONSTRAINT qamariya_cms_versions_resource_version_unique UNIQUE (resource_id, version)
);
CREATE INDEX IF NOT EXISTS qamariya_cms_versions_history_idx
  ON qamariya_cms_versions (resource_id, version DESC);

CREATE TABLE IF NOT EXISTS qamariya_cms_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  action text NOT NULL CHECK (action IN ('created','updated','submitted_for_review','published','archived','restored')),
  resource_id text NOT NULL REFERENCES qamariya_cms_documents(id) ON DELETE RESTRICT,
  previous_version integer,
  next_version integer NOT NULL CHECK (next_version > 0),
  occurred_at timestamptz NOT NULL,
  request_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS qamariya_cms_audit_resource_time_idx
  ON qamariya_cms_audit (resource_id, occurred_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS qamariya_cms_idempotency (
  actor_id text NOT NULL,
  operation text NOT NULL,
  request_id text NOT NULL,
  payload_fingerprint text NOT NULL,
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_id, operation, request_id)
);
CREATE INDEX IF NOT EXISTS qamariya_cms_idempotency_created_idx
  ON qamariya_cms_idempotency (created_at);
