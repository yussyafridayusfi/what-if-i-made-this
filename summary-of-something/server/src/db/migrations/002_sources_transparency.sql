-- Source transparency and real-data fields.

ALTER TABLE sources
  ADD COLUMN IF NOT EXISTS connector_id   text,
  ADD COLUMN IF NOT EXISTS homepage       text,
  ADD COLUMN IF NOT EXISTS access_method  text NOT NULL DEFAULT 'sample',
  ADD COLUMN IF NOT EXISTS status         text NOT NULL DEFAULT 'collected',
  ADD COLUMN IF NOT EXISTS status_reason  text,
  ADD COLUMN IF NOT EXISTS record_count   integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS collected_at   timestamptz;

ALTER TABLE sources DROP CONSTRAINT IF EXISTS sources_access_method_check;
ALTER TABLE sources ADD CONSTRAINT sources_access_method_check
  CHECK (access_method IN ('official_api', 'public_feed', 'public_page', 'sample'));
ALTER TABLE sources DROP CONSTRAINT IF EXISTS sources_status_check;
ALTER TABLE sources ADD CONSTRAINT sources_status_check
  CHECK (status IN ('collected', 'empty', 'skipped', 'failed', 'unsupported'));

-- `url` already exists on sources; it now holds the original search / source URL (keys removed).

ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS content_type  text NOT NULL DEFAULT 'review',
  ADD COLUMN IF NOT EXISTS external_id   text,
  ADD COLUMN IF NOT EXISTS title         text,
  ADD COLUMN IF NOT EXISTS collected_at  timestamptz;

ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_content_type_check;
ALTER TABLE reviews ADD CONSTRAINT reviews_content_type_check
  CHECK (content_type IN ('review', 'comment', 'discussion', 'rating'));

CREATE INDEX IF NOT EXISTS reviews_content_type_idx ON reviews(analysis_id, content_type);

ALTER TABLE analyses
  ADD COLUMN IF NOT EXISTS progress_detail jsonb;
