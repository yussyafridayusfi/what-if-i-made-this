// Mock sentiment classifier.
// For sample reviews it trusts the generation-time hint (the text was built from a labeled template).
// For anything else it falls back to a tiny EN/ID keyword lexicon. This is NOT real sentiment analysis.

import type { Sentiment } from '@insightly/shared';
import type { CollectedReview, ResearchRequest, SentimentAnalyzer } from '../types.js';
import { CATEGORY_TEMPLATES } from './templates.js';

const POSITIVE_WORDS = [
  'good', 'great', 'excellent', 'amazing', 'love', 'loved', 'enjoyed', 'recommend', 'beautiful', 'perfect', 'impressed', 'worth',
  'bagus', 'mantap', 'keren', 'suka', 'enak', 'rekomen', 'puas', 'memuaskan', 'indah', 'luar biasa', 'seru',
];
const NEGATIVE_WORDS = [
  'bad', 'terrible', 'boring', 'disappointed', 'disappointing', 'worst', 'slow', 'expensive', 'overpriced', 'dirty', 'skip', 'not recommend',
  'jelek', 'buruk', 'kecewa', 'mengecewakan', 'lambat', 'mahal', 'kotor', 'bosan', 'membosankan', 'tidak rekomen',
];

export function lexiconSentiment(text: string): { sentiment: Sentiment; score: number } {
  const lower = text.toLowerCase();
  const pos = POSITIVE_WORDS.filter((w) => lower.includes(w)).length;
  const neg = NEGATIVE_WORDS.filter((w) => lower.includes(w)).length;
  const total = pos + neg;
  if (total === 0) return { sentiment: 'neutral', score: 0 };
  const score = (pos - neg) / total;
  return { sentiment: score > 0.2 ? 'positive' : score < -0.2 ? 'negative' : 'neutral', score };
}

const SCORE_BY_LABEL: Record<Sentiment, number> = { positive: 0.8, neutral: 0, negative: -0.8 };

export class MockSentimentAnalyzer implements SentimentAnalyzer {
  readonly id = 'mock-sentiment';
  readonly description = 'Sample mode: labels come from the templates used to generate the synthetic reviews.';

  async classify(review: CollectedReview, request: ResearchRequest) {
    if (review.sampleHint) {
      // Convert template topic keys into display labels in the answer language.
      const topicTemplates = CATEGORY_TEMPLATES[request.category].topics;
      const topics = review.sampleHint.topics.map(
        (key) => topicTemplates.find((tp) => tp.key === key)?.label[request.answerLanguage] ?? key,
      );
      return {
        sentiment: review.sampleHint.sentiment,
        sentimentScore: SCORE_BY_LABEL[review.sampleHint.sentiment],
        topics,
      };
    }
    const { sentiment, score } = lexiconSentiment(review.content);
    return { sentiment, sentimentScore: Math.round(score * 100) / 100, topics: [] };
  }
}
