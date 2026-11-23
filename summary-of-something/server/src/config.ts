import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import type { DataMode } from '@insightly/shared';

const here = path.dirname(fileURLToPath(import.meta.url));
export const projectRoot = path.resolve(here, '..', '..');

// Load the root .env (summary-of-something/.env). Existing env vars win.
dotenv.config({ path: path.join(projectRoot, '.env') });

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function str(name: string): string {
  return (process.env[name] ?? '').trim();
}

/** `real` (default) collects from public sources; `sample` uses synthetic, labeled data. */
function parseDataMode(raw: string): DataMode {
  return raw === 'sample' ? 'sample' : 'real';
}

export const config = {
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/insightly',
  // API_PORT (not PORT) so tools that inject PORT for the web dev server don't move the API.
  port: intFromEnv('API_PORT', 4100),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5174',
  dataMode: parseDataMode(str('DATA_MODE')),
  mockStepDelayMs: intFromEnv('MOCK_PROCESSING_DELAY_MS', 1000),
  workerPollIntervalMs: intFromEnv('WORKER_POLL_INTERVAL_MS', 1000),
  clientDistDir: path.join(projectRoot, 'client', 'dist'),

  // Collection limits
  maxRecordsPerSource: intFromEnv('MAX_RECORDS_PER_SOURCE', 100),
  sourceTimeoutMs: intFromEnv('SOURCE_TIMEOUT_MS', 20000),
  minRecords: intFromEnv('MIN_RECORDS', 10),
  userAgent: str('HTTP_USER_AGENT') || 'Insightly/0.2 (local research tool)',

  // Source credentials (all optional; connectors without them are skipped and reported)
  youtubeApiKey: str('YOUTUBE_API_KEY'),
  tmdbApiKey: str('TMDB_API_KEY'),
  redditClientId: str('REDDIT_CLIENT_ID'),
  redditClientSecret: str('REDDIT_CLIENT_SECRET'),
  redditUserAgent: str('REDDIT_USER_AGENT'),
  // No-key sources (optional tuning)
  mastodonInstances: str('MASTODON_INSTANCES')
    .split(',')
    .map((h) => h.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter(Boolean),
  stackExchangeKey: str('STACKEXCHANGE_KEY'),

  // AI provider: `none` = built-in rule-based analysis and template summary.
  aiProvider: (str('AI_PROVIDER') || 'none') as 'none' | 'anthropic',
  anthropicApiKey: str('ANTHROPIC_API_KEY'),
  anthropicModel: str('ANTHROPIC_MODEL') || 'claude-opus-5-5',
};
