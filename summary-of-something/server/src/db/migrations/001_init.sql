-- Insightly initial schema.
-- gen_random_uuid() is built in since PostgreSQL 13.

CREATE TABLE IF NOT EXISTS conversations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS analyses (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  question         text NOT NULL,
  category         text NOT NULL DEFAULT 'general',
  subjects         text[] NOT NULL DEFAULT '{}',
  status           text NOT NULL DEFAULT 'queued'
                   CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  progress         integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  current_step     text,
  data_mode        text NOT NULL DEFAULT 'sample' CHECK (data_mode IN ('sample', 'real')),
  answer_language  text NOT NULL DEFAULT 'auto',
  result           jsonb,
  error            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  started_at       timestamptz,
  completed_at     timestamptz
);

CREATE INDEX IF NOT EXISTS analyses_conversation_idx ON analyses(conversation_id);
CREATE INDEX IF NOT EXISTS analyses_status_idx ON analyses(status, created_at);

CREATE TABLE IF NOT EXISTS messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content          text NOT NULL,
  analysis_id      uuid REFERENCES analyses(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages(conversation_id, created_at);

-- Provenance: every review points at the source it came from.
CREATE TABLE IF NOT EXISTS sources (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id  uuid NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  name         text NOT NULL,
  kind         text NOT NULL,
  url          text,
  is_sample    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sources_analysis_idx ON sources(analysis_id);

CREATE TABLE IF NOT EXISTS reviews (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id      uuid NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  source_id        uuid NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  subject          text,
  author           text,
  content          text NOT NULL,          -- original text, preserved as collected
  language         text NOT NULL CHECK (language IN ('en', 'id')),
  sentiment        text NOT NULL CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  sentiment_score  real NOT NULL DEFAULT 0,
  rating           real,
  rating_scale     real,
  published_at     timestamptz,
  original_url     text,
  topics           text[] NOT NULL DEFAULT '{}',
  content_hash     text NOT NULL,          -- for duplicate detection
  is_sample        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (analysis_id, content_hash)
);

CREATE INDEX IF NOT EXISTS reviews_analysis_idx ON reviews(analysis_id);
CREATE INDEX IF NOT EXISTS reviews_source_idx ON reviews(source_id);

CREATE TABLE IF NOT EXISTS settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
