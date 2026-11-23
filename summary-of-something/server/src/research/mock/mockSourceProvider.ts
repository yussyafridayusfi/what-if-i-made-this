// Deterministic SAMPLE data provider. Generates synthetic reviews from phrase templates.
// Everything it returns is flagged isSample = true and uses placeholder source names.

import type { ContentType, Language, Sentiment } from '@insightly/shared';
import type { CollectedReview, CollectedSource, CollectionResult, ResearchRequest } from '../types.js';
import { SeededRandom } from './seededRandom.js';
import { CATEGORY_TEMPLATES, CLOSERS, NEUTRAL_TOPIC_PHRASES, OPENERS } from './templates.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const RATING_SCALE = 5;

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

function fill(template: string, subject: string, topicLabel = ''): string {
  return template.replace(/\{s\}/g, subject).replace(/\{t\}/g, topicLabel);
}

function ratingFor(sentiment: Sentiment, rng: SeededRandom): number {
  if (sentiment === 'positive') return rng.chance(0.65) ? 5 : 4;
  if (sentiment === 'negative') return rng.chance(0.55) ? 1 : 2;
  return rng.chance(0.7) ? 3 : rng.pick([2, 4]);
}

export interface MockProviderOptions {
  /** Fixed "now" for date generation. Defaults to the current time. */
  now?: Date;
}

export class MockSourceProvider {
  readonly id = 'mock-sample';
  readonly dataMode = 'sample' as const;

  constructor(private readonly options: MockProviderOptions = {}) {}

  async collect(request: ResearchRequest): Promise<CollectionResult> {
    return this.collectSync(request);
  }

  collectSync(request: ResearchRequest): CollectionResult {
    const template = CATEGORY_TEMPLATES[request.category];
    const now = this.options.now ?? new Date();

    const collectedAt = now.toISOString();
    const sources: CollectedSource[] = template.sources.map((s, i) => ({
      key: `sample-${i}`,
      connectorId: `sample-${i}`,
      name: s.name,
      kind: s.kind,
      homepage: null,
      accessMethod: 'sample',
      url: null,
      isSample: true,
      hasRatings: s.hasRatings,
      status: 'collected',
      statusReason: 'Synthetic sample data (DATA_MODE=sample).',
      recordCount: 0,
      collectedAt,
    }));
    const contentTypeFor = (kind: string): ContentType =>
      /review/.test(kind) ? 'review' : /forum/.test(kind) ? 'discussion' : 'comment';

    const reviews: CollectedReview[] = [];

    for (const subject of request.subjects) {
      const rng = new SeededRandom(`${request.category}|${normalize(request.question)}|${normalize(subject)}`);

      // Per-subject opinion profile.
      const positiveRate = rng.range(0.38, 0.74);
      const negativeRate = rng.range(0.1, Math.min(0.4, 0.95 - positiveRate));
      const topicWeights = template.topics.map(() => rng.range(0.4, 2.2));
      // Some topics lean negative, some lean positive, to create distinct "complaints" and "praise".
      const topicNegBias = template.topics.map(() => rng.range(0.4, 1.8));
      const indonesianShare = request.questionLanguage === 'id' ? rng.range(0.5, 0.7) : rng.range(0.2, 0.4);
      const sourceWeights = sources.map((_, i) => (i === 0 ? 1.4 : rng.range(0.6, 1.2)));
      const count = rng.int(64, 140);

      for (let i = 0; i < count; i++) {
        const roll = rng.next();
        const sentiment: Sentiment = roll < positiveRate ? 'positive' : roll < positiveRate + negativeRate ? 'negative' : 'neutral';
        const language: Language = rng.chance(indonesianShare) ? 'id' : 'en';

        const weights = topicWeights.map((w, idx) =>
          sentiment === 'negative' ? w * topicNegBias[idx] : sentiment === 'positive' ? w / topicNegBias[idx] : w,
        );
        const topicCount = rng.chance(0.35) ? 2 : 1;
        const chosen = new Set<number>();
        while (chosen.size < topicCount) {
          chosen.add(template.topics.indexOf(rng.weighted(template.topics, weights)));
        }
        const topics = [...chosen].map((idx) => template.topics[idx]);

        const parts: string[] = [];
        parts.push(fill(rng.pick(OPENERS[sentiment][language]), subject));
        for (const topic of topics) {
          if (sentiment === 'neutral') {
            parts.push(fill(rng.pick(NEUTRAL_TOPIC_PHRASES[language]), subject, topic.label[language]));
          } else {
            parts.push(rng.pick(topic[sentiment][language]));
          }
        }
        parts.push(rng.pick(CLOSERS[sentiment][language]));
        const content = parts.filter(Boolean).join(' ');

        const source = rng.weighted(sources, sourceWeights);
        const rating = source.hasRatings ? ratingFor(sentiment, rng) : null;
        const daysAgo = Math.floor(rng.range(1, 540));

        reviews.push({
          sourceKey: source.key,
          subject,
          author: rng.chance(0.85) ? `Sample user ${String(rng.int(1, 9999)).padStart(4, '0')}` : null,
          title: null,
          content,
          contentType: contentTypeFor(source.kind),
          externalId: null,
          collectedAt,
          language,
          rating,
          ratingScale: rating === null ? null : RATING_SCALE,
          publishedAt: rng.chance(0.92) ? new Date(now.getTime() - daysAgo * DAY_MS).toISOString() : null,
          originalUrl: null,
          isSample: true,
          sampleHint: { sentiment, topics: topics.map((tp) => tp.key) },
        });
      }

      // Simulate cross-posted duplicates so the dedupe step has something to do.
      const dupes = rng.int(2, 6);
      for (let d = 0; d < dupes; d++) {
        const original = rng.pick(reviews.filter((r) => r.subject === subject));
        const other = rng.pick(sources.filter((s) => s.key !== original.sourceKey));
        reviews.push({
          ...original,
          sourceKey: other.key,
          contentType: contentTypeFor(other.kind),
          rating: other.hasRatings ? original.rating ?? ratingFor(original.sampleHint!.sentiment, rng) : null,
          ratingScale: other.hasRatings ? RATING_SCALE : null,
        });
      }
    }

    for (const s of sources) s.recordCount = reviews.filter((r) => r.sourceKey === s.key).length;
    return { sources, reviews };
  }
}
