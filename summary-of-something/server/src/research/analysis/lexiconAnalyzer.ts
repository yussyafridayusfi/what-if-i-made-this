import type { CollectedReview, ResearchRequest, SentimentAnalyzer } from '../types.js';
import { aspectsFor, extractAspects } from './aspects.js';
import { analyzeSentiment } from './lexicon.js';

/** Default analyzer for real data: EN/ID lexicon sentiment + keyword aspect extraction. */
export class LexiconSentimentAnalyzer implements SentimentAnalyzer {
  readonly id = 'lexicon-en-id';
  readonly description =
    'Rule-based English/Indonesian sentiment lexicon with negation, intensifier and contrast handling; topics from keyword dictionaries.';

  async classify(review: CollectedReview, request: ResearchRequest) {
    const text = review.title && review.contentType === 'review' ? `${review.title}. ${review.content}` : review.content;
    const result = analyzeSentiment(text);
    const aspects = aspectsFor(request.category, request.mentionsApp);
    return {
      sentiment: result.sentiment,
      sentimentScore: result.score,
      topics: extractAspects(text, aspects, request.answerLanguage),
    };
  }
}
