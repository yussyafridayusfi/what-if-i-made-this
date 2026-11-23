// Pure aggregation over classified reviews. No I/O, no randomness — easy to test and
// reused by every provider (sample today, real connectors later).

import type {
  ContentType,
  ContentTypeStat,
  Language,
  LanguageStat,
  RatingBucket,
  Sentiment,
  SentimentCounts,
  SourceStat,
  SubjectBreakdown,
  TopicStat,
  TrendPoint,
} from '@insightly/shared';

export interface AggregateReview {
  sourceId: string;
  subject: string | null;
  language: Language;
  sentiment: Sentiment;
  rating: number | null;
  ratingScale: number | null;
  topics: string[];
  contentType?: ContentType;
  publishedAt?: string | null;
}

export interface AggregateSource {
  id: string;
  name: string;
  kind: string;
}

export interface Aggregates {
  subjects: string[];
  totalReviews: number;
  duplicatesRemoved: number;
  sentiment: SentimentCounts;
  sentimentPercent: SentimentCounts;
  averageRating: number | null;
  ratingScale: number | null;
  ratingDistribution: RatingBucket[];
  positiveTopics: TopicStat[];
  negativeTopics: TopicStat[];
  /** All topics by total mentions, regardless of sentiment. */
  overallTopics: TopicStat[];
  sources: SourceStat[];
  languages: LanguageStat[];
  subjectBreakdown: SubjectBreakdown[];
  contentTypes: ContentTypeStat[];
  trend: TrendPoint[];
}

const TOP_TOPICS = 6;

export function countSentiment(reviews: Pick<AggregateReview, 'sentiment'>[]): SentimentCounts {
  const counts: SentimentCounts = { positive: 0, neutral: 0, negative: 0 };
  for (const r of reviews) counts[r.sentiment]++;
  return counts;
}

/** Percentages that always sum to exactly 100 (largest-remainder method). Zero total → all zeros. */
export function toPercent(counts: SentimentCounts): SentimentCounts {
  const keys: (keyof SentimentCounts)[] = ['positive', 'neutral', 'negative'];
  const total = keys.reduce((sum, k) => sum + counts[k], 0);
  if (total === 0) return { positive: 0, neutral: 0, negative: 0 };
  const raw = keys.map((k) => (counts[k] / total) * 100);
  const floored = raw.map(Math.floor);
  let remainder = 100 - floored.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) {
    if (remainder <= 0) break;
    floored[i]++;
    remainder--;
  }
  return { positive: floored[0], neutral: floored[1], negative: floored[2] };
}

function topicStats(reviews: AggregateReview[], limit = TOP_TOPICS): TopicStat[] {
  const counts = new Map<string, number>();
  for (const r of reviews) for (const topic of new Set(r.topics)) counts.set(topic, (counts.get(topic) ?? 0) + 1);
  const denominator = reviews.length || 1;
  return [...counts.entries()]
    .map(([topic, count]) => ({ topic, count, share: Math.round((count / denominator) * 1000) / 10 }))
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
    .slice(0, limit);
}

function averageRating(reviews: AggregateReview[]): { average: number | null; scale: number | null } {
  const rated = reviews.filter((r) => r.rating !== null && r.ratingScale !== null);
  if (rated.length === 0) return { average: null, scale: null };
  const scale = 5; // Normalize every rating onto a 5-point scale (TMDB uses /10).
  const sum = rated.reduce((acc, r) => acc + (r.rating! / r.ratingScale!) * scale, 0);
  return { average: Math.round((sum / rated.length) * 100) / 100, scale };
}

/** Monthly sentiment buckets (last 24 months with data). Empty unless at least two months exist. */
export function sentimentTrend(reviews: AggregateReview[]): TrendPoint[] {
  const months = new Map<string, TrendPoint>();
  for (const r of reviews) {
    if (!r.publishedAt) continue;
    const d = new Date(r.publishedAt);
    if (Number.isNaN(d.getTime())) continue;
    const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const point = months.get(month) ?? { month, positive: 0, neutral: 0, negative: 0, total: 0 };
    point[r.sentiment]++;
    point.total++;
    months.set(month, point);
  }
  const points = [...months.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-24);
  return points.length >= 2 ? points : [];
}

export function aggregate(
  reviews: AggregateReview[],
  sources: AggregateSource[],
  subjects: string[],
  duplicatesRemoved: number,
): Aggregates {
  const sentiment = countSentiment(reviews);
  const { average, scale } = averageRating(reviews);

  const ratingDistribution: RatingBucket[] = [];
  if (scale !== null) {
    const buckets = new Map<number, number>();
    for (let v = 1; v <= scale; v++) buckets.set(v, 0);
    for (const r of reviews) {
      if (r.rating === null || r.ratingScale === null) continue;
      const v = Math.min(scale, Math.max(1, Math.round((r.rating / r.ratingScale) * scale)));
      buckets.set(v, (buckets.get(v) ?? 0) + 1);
    }
    for (const [rating, count] of buckets) ratingDistribution.push({ rating, count });
  }

  const sourceStats: SourceStat[] = sources
    .map((s) => {
      const own = reviews.filter((r) => r.sourceId === s.id);
      return { sourceId: s.id, name: s.name, kind: s.kind, count: own.length, sentiment: countSentiment(own) };
    })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const languageCounts = new Map<Language, number>();
  for (const r of reviews) languageCounts.set(r.language, (languageCounts.get(r.language) ?? 0) + 1);
  const languages: LanguageStat[] = [...languageCounts.entries()]
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count);

  const subjectBreakdown: SubjectBreakdown[] =
    subjects.length > 1
      ? subjects.map((subject) => {
          const own = reviews.filter((r) => r.subject === subject);
          const counts = countSentiment(own);
          return {
            subject,
            totalReviews: own.length,
            sentiment: counts,
            sentimentPercent: toPercent(counts),
            averageRating: averageRating(own).average,
            positiveTopics: topicStats(own.filter((r) => r.sentiment === 'positive'), 4),
            negativeTopics: topicStats(own.filter((r) => r.sentiment === 'negative'), 4),
          };
        })
      : [];

  return {
    subjects,
    totalReviews: reviews.length,
    duplicatesRemoved,
    sentiment,
    sentimentPercent: toPercent(sentiment),
    averageRating: average,
    ratingScale: scale,
    ratingDistribution,
    positiveTopics: topicStats(reviews.filter((r) => r.sentiment === 'positive')),
    negativeTopics: topicStats(reviews.filter((r) => r.sentiment === 'negative')),
    overallTopics: topicStats(reviews, 8),
    sources: sourceStats,
    languages,
    subjectBreakdown,
    contentTypes: contentTypeStats(reviews),
    trend: sentimentTrend(reviews),
  };
}

function contentTypeStats(reviews: AggregateReview[]): ContentTypeStat[] {
  const counts = new Map<ContentType, number>();
  for (const r of reviews) if (r.contentType) counts.set(r.contentType, (counts.get(r.contentType) ?? 0) + 1);
  return [...counts.entries()].map(([contentType, count]) => ({ contentType, count })).sort((a, b) => b.count - a.count);
}
