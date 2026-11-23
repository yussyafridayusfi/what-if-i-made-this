// Shared, type-only contracts between the Insightly server and client.
// Keep this file free of runtime code so both sides can import it with `import type`.

export type Category = 'movie_tv' | 'music' | 'product' | 'place' | 'youtube' | 'podcast' | 'general';
export type AnalysisStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type Sentiment = 'positive' | 'neutral' | 'negative';
export type Language = 'en' | 'id';
/** `sample` = deterministic synthetic data. `real` is reserved for future connectors. */
export type DataMode = 'sample' | 'real';
export type MessageRole = 'user' | 'assistant' | 'system';
/** What kind of feedback a record is. A discussion comment is not a formal review. */
export type ContentType = 'review' | 'comment' | 'discussion' | 'rating';
/** How a source was accessed. */
export type AccessMethod = 'official_api' | 'public_feed' | 'public_page' | 'sample';
/** Outcome of trying a candidate source for one analysis. */
export type SourceStatus = 'collected' | 'empty' | 'skipped' | 'failed' | 'unsupported';

export interface SourceStatusInfo {
  connectorId: string;
  name: string;
  homepage: string | null;
  accessMethod: AccessMethod | null;
  status: SourceStatus;
  /** Why a source was skipped, empty, failed or unsupported. */
  reason: string | null;
  recordCount: number;
  /** The original search / source URL (API keys removed). */
  queryUrl: string | null;
  collectedAt: string | null;
}

export type SourceProgressState = 'pending' | 'running' | SourceStatus;

export interface ProgressDetail {
  sources: {
    connectorId: string;
    name: string;
    state: SourceProgressState;
    recordCount: number;
    reason: string | null;
  }[];
}

export interface TrendPoint {
  /** YYYY-MM */
  month: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
}

export interface EvidenceQuote {
  contentHash: string;
  excerpt: string;
  sourceName: string;
  url: string | null;
  language: Language;
}

export interface Evidence {
  topic: string;
  polarity: 'positive' | 'negative';
  quotes: EvidenceQuote[];
}

export interface Methodology {
  /** Records returned by sources before de-duplication. */
  recordsCollected: number;
  recordsAnalyzed: number;
  duplicatesRemoved: number;
  ratedRecords: number;
  sourcesUsed: string[];
  sourcesNotUsed: number;
  dateRange: { from: string; to: string } | null;
  sentimentMethod: string;
  ratingNote: string;
  limitations: string[];
  collectedAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  analysisId: string | null;
  createdAt: string;
}

export interface AnalysisStep {
  key: string;
  label: string;
}

export interface AnalysisSummary {
  id: string;
  conversationId: string;
  question: string;
  category: Category;
  subjects: string[];
  status: AnalysisStatus;
  progress: number;
  currentStep: string | null;
  dataMode: DataMode;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  /** Ordered list of pipeline steps, so the client can render a progress checklist. */
  steps: AnalysisStep[];
  /** Live per-source collection status while the analysis runs. */
  progressDetail: ProgressDetail | null;
}

export interface Analysis extends AnalysisSummary {
  result: AnalysisResult | null;
}

export interface SentimentCounts {
  positive: number;
  neutral: number;
  negative: number;
}

export interface TopicStat {
  topic: string;
  /** Number of reviews (of the given polarity) mentioning the topic. */
  count: number;
  /** Percentage of reviews of that polarity mentioning the topic (0–100). */
  share: number;
}

export interface SourceStat {
  sourceId: string;
  name: string;
  kind: string;
  count: number;
  sentiment: SentimentCounts;
}

export interface ContentTypeStat {
  contentType: ContentType;
  count: number;
}

export interface RatingBucket {
  rating: number;
  count: number;
}

export interface LanguageStat {
  language: Language;
  count: number;
}

export interface SubjectBreakdown {
  subject: string;
  totalReviews: number;
  sentiment: SentimentCounts;
  sentimentPercent: SentimentCounts;
  averageRating: number | null;
  positiveTopics: TopicStat[];
  negativeTopics: TopicStat[];
}

export interface ResearchAnswer {
  language: Language;
  /** Short headline verdict, e.g. "Mostly positive". */
  verdict: string;
  directAnswer: string;
  summary: string;
  positives: string[];
  negatives: string[];
  recurringTopics: string[];
  observations: string[];
  limitations: string[];
}

export interface AnalysisResult {
  dataMode: DataMode;
  isSample: boolean;
  sampleNotice: string;
  category: Category;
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
  sources: SourceStat[];
  languages: LanguageStat[];
  /** Populated for comparison questions (two or more subjects). */
  subjectBreakdown: SubjectBreakdown[];
  contentTypes: ContentTypeStat[];
  /** Monthly sentiment, only when records span at least two months. */
  trend: TrendPoint[];
  /** Example records backing the top positive / negative topics. */
  evidence: Evidence[];
  /** Every candidate source considered, including skipped and unsupported ones. */
  sourceStatuses: SourceStatusInfo[];
  methodology: Methodology;
  /** True when too few records were found to draw conclusions. */
  insufficientData: boolean;
  answer: ResearchAnswer;
  generatedAt: string;
}

export interface ConnectorInfo {
  id: string;
  name: string;
  homepage: string;
  accessMethod: AccessMethod;
  contentTypes: ContentType[];
  configured: boolean;
  requiredEnv: string[];
  description: string;
}

export interface UnsupportedSourceInfo {
  id: string;
  name: string;
  homepage: string;
  reason: string;
}

export interface SourcesOverview {
  dataMode: DataMode;
  connectors: ConnectorInfo[];
  unsupported: UnsupportedSourceInfo[];
  aiProvider: string;
}

export interface Review {
  id: string;
  analysisId: string;
  sourceId: string;
  sourceName: string;
  sourceKind: string;
  subject: string | null;
  author: string | null;
  title: string | null;
  content: string;
  contentType: ContentType;
  externalId: string | null;
  collectedAt: string | null;
  language: Language;
  sentiment: Sentiment;
  sentimentScore: number;
  rating: number | null;
  ratingScale: number | null;
  publishedAt: string | null;
  originalUrl: string | null;
  topics: string[];
  isSample: boolean;
}

export interface ReviewPage {
  items: Review[];
  total: number;
  page: number;
  pageSize: number;
  sources: { id: string; name: string }[];
}

export interface ConversationDetail {
  conversation: Conversation;
  messages: Message[];
  analyses: Analysis[];
}

export interface CreateConversationResponse {
  conversation: Conversation;
  message: Message;
  analysis: AnalysisSummary;
}

export interface HistoryItem {
  conversation: Conversation;
  messageCount: number;
  latestAnalysis: AnalysisSummary | null;
}

export type AnswerLanguagePreference = 'auto' | 'en' | 'id';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  answerLanguage: AnswerLanguagePreference;
  theme: ThemePreference;
}

export interface HealthResponse {
  ok: boolean;
  database: boolean;
  dataMode: DataMode;
}

export interface ApiError {
  error: string;
  details?: unknown;
}
