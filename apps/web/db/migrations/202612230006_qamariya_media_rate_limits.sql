CREATE TABLE IF NOT EXISTS qamariya_media_rate_limit_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id text NOT NULL CHECK(length(actor_id) BETWEEN 1 AND 200),resource text NOT NULL CHECK(resource='cloudinary-image-upload'),size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 1 AND 12582912),consumed_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS qamariya_media_rate_limit_actor_window_idx ON qamariya_media_rate_limit_events(actor_id,resource,consumed_at DESC);
ALTER TABLE qamariya_media_rate_limit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON qamariya_media_rate_limit_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,DELETE ON qamariya_media_rate_limit_events TO service_role;
GRANT USAGE,SELECT ON SEQUENCE qamariya_media_rate_limit_events_id_seq TO service_role;
