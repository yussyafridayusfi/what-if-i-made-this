// Core research types shared by the pipeline, discovery, connectors and analyzers.

import type {
  AccessMethod,
  Category,
  ContentType,
  DataMode,
  Evidence,
  Language,
  ResearchAnswer,
  Sentiment,
  SourceStatus,
  SourceStatusInfo,
} from '@insightly/shared';
import type { Aggregates } from './aggregate.js';

export interface ResearchRequest {
  question: string;
  category: Category;
  subjects: string[];
  /** Language the research answer should be written in. */
  answerLanguage: Language;
  /** Language the question appears to be written in (also used as a market hint). */
  questionLanguage: Language;
  isComparison: boolean;
  /** True when the question explicitly mentions an app ("app", "aplikasi"). */
  mentionsApp: boolean;
  /** A YouTube video id found in the question, if any. */
  youtubeVideoId: string | null;
}

/** A source as it is stored for one analysis: one row per candidate (collected or not). */
export interface CollectedSource {
  key: string;
  connectorId: string;
  name: string;
  kind: string;
  homepage: string | null;
  accessMethod: AccessMethod;
  /** Original search / source URL with API keys removed. */
  url: string | null;
  isSample: boolean;
  hasRatings: boolean;
  status: SourceStatus;
  statusReason: string | null;
  recordCount: number;
  collectedAt: string | null;
}

export interface CollectedReview {
  sourceKey: string;
  subject: string | null;
  author: string | null;
  title: string | null;
  /** Original text, preserved exactly as collected (HTML stripped). */
  content: string;
  contentType: ContentType;
  externalId: string | null;
  /** Language reported by the source, or detected. */
  language: Language;
  rating: number | null;
  ratingScale: number | null;
  publishedAt: string | null;
  collectedAt: string | null;
  originalUrl: string | null;
  isSample: boolean;
  /** Generation-time labels: only the sample connector sets these. */
  sampleHint?: { sentiment: Sentiment; topics: string[] };
}

export interface ClassifiedReview extends CollectedReview {
  sentiment: Sentiment;
  sentimentScore: number;
  topics: string[];
  contentHash: string;
}

export interface CollectionResult {
  sources: CollectedSource[];
  reviews: CollectedReview[];
}

export interface SentimentAnalyzer {
  readonly id: string;
  /** Human-readable method description shown in the methodology. */
  readonly description: string;
  classify(
    review: CollectedReview,
    request: ResearchRequest,
  ): Promise<Pick<ClassifiedReview, 'sentiment' | 'sentimentScore' | 'topics'>>;
}

export interface ReportContext {
  request: ResearchRequest;
  aggregates: Aggregates;
  dataMode: DataMode;
  isSample: boolean;
  insufficientData: boolean;
  sourceStatuses: SourceStatusInfo[];
  limitations: string[];
  /** Example records backing the top topics (for AI summaries). */
  evidence: Evidence[];
}

export interface ReportGenerator {
  readonly id: string;
  generate(context: ReportContext): Promise<ResearchAnswer>;
}
