import type { AccessMethod, AnalysisStatus, Category, ContentType, Language, Sentiment, SourceStatus } from '@insightly/shared';

export const CATEGORY_LABELS: Record<Category, string> = {
  movie_tv: 'Movies & TV',
  music: 'Music',
  product: 'Products',
  place: 'Places',
  youtube: 'YouTube',
  podcast: 'Podcasts',
  general: 'General',
};

export const LANGUAGE_LABELS: Record<Language, string> = { en: 'English', id: 'Indonesian' };

export const SENTIMENT_LABELS: Record<Sentiment, string> = {
  positive: 'Positive',
  neutral: 'Neutral',
  negative: 'Negative',
};

export const SENTIMENT_COLORS: Record<Sentiment, string> = {
  positive: 'var(--positive)',
  neutral: 'var(--neutral)',
  negative: 'var(--negative)',
};

export const STATUS_LABELS: Record<AnalysisStatus, string> = {
  queued: 'Queued',
  processing: 'Researching',
  completed: 'Completed',
  failed: 'Failed',
};

export function formatDate(value: string | null, withTime = false): string {
  if (!value) return '—';
  const d = new Date(value);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatRelative(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(value);
}

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  review: 'Review',
  comment: 'Comment',
  discussion: 'Discussion post',
  rating: 'Rating',
};

export const ACCESS_METHOD_LABELS: Record<AccessMethod, string> = {
  official_api: 'Official API',
  public_feed: 'Public feed',
  public_page: 'Public page',
  sample: 'Sample data',
};

export const SOURCE_STATUS_LABELS: Record<SourceStatus, string> = {
  collected: 'Collected',
  empty: 'No matches',
  skipped: 'Skipped',
  failed: 'Failed',
  unsupported: 'Not available',
};

export function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return null;
  }
}
