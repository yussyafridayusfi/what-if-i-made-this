import type {
  Analysis,
  AnalysisResult,
  ContentType,
  ProgressDetail,
  AnalysisSummary,
  Category,
  Conversation,
  DataMode,
  Language,
  Message,
  MessageRole,
  Review,
  Sentiment,
  AnalysisStatus,
} from '@insightly/shared';
import { PIPELINE_STEPS } from '../research/pipeline.js';

const iso = (v: Date | string | null): string | null => (v === null ? null : new Date(v).toISOString());

export interface ConversationRow {
  id: string;
  title: string;
  created_at: Date;
  updated_at: Date;
}

export function mapConversation(r: ConversationRow): Conversation {
  return { id: r.id, title: r.title, createdAt: iso(r.created_at)!, updatedAt: iso(r.updated_at)! };
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  analysis_id: string | null;
  created_at: Date;
}

export function mapMessage(r: MessageRow): Message {
  return {
    id: r.id,
    conversationId: r.conversation_id,
    role: r.role as MessageRole,
    content: r.content,
    analysisId: r.analysis_id,
    createdAt: iso(r.created_at)!,
  };
}

export interface AnalysisRow {
  id: string;
  conversation_id: string;
  question: string;
  category: string;
  subjects: string[];
  status: string;
  progress: number;
  current_step: string | null;
  data_mode: string;
  answer_language: string;
  result: AnalysisResult | null;
  progress_detail?: ProgressDetail | null;
  error: string | null;
  created_at: Date;
  started_at: Date | null;
  completed_at: Date | null;
}

export function mapAnalysisSummary(r: AnalysisRow): AnalysisSummary {
  return {
    id: r.id,
    conversationId: r.conversation_id,
    question: r.question,
    category: r.category as Category,
    subjects: r.subjects,
    status: r.status as AnalysisStatus,
    progress: r.progress,
    currentStep: r.current_step,
    dataMode: r.data_mode as DataMode,
    error: r.error,
    createdAt: iso(r.created_at)!,
    startedAt: iso(r.started_at),
    completedAt: iso(r.completed_at),
    steps: PIPELINE_STEPS,
    progressDetail: r.progress_detail ?? null,
  };
}

export function mapAnalysis(r: AnalysisRow): Analysis {
  return { ...mapAnalysisSummary(r), result: r.result };
}

export interface ReviewRow {
  id: string;
  analysis_id: string;
  source_id: string;
  source_name: string;
  source_kind: string;
  subject: string | null;
  author: string | null;
  title: string | null;
  content: string;
  content_type: string;
  external_id: string | null;
  collected_at: Date | null;
  language: string;
  sentiment: string;
  sentiment_score: number;
  rating: number | null;
  rating_scale: number | null;
  published_at: Date | null;
  original_url: string | null;
  topics: string[];
  is_sample: boolean;
}

export function mapReview(r: ReviewRow): Review {
  return {
    id: r.id,
    analysisId: r.analysis_id,
    sourceId: r.source_id,
    sourceName: r.source_name,
    sourceKind: r.source_kind,
    subject: r.subject,
    author: r.author,
    title: r.title,
    content: r.content,
    contentType: r.content_type as ContentType,
    externalId: r.external_id,
    collectedAt: iso(r.collected_at),
    language: r.language as Language,
    sentiment: r.sentiment as Sentiment,
    sentimentScore: r.sentiment_score,
    rating: r.rating,
    ratingScale: r.rating_scale,
    publishedAt: iso(r.published_at),
    originalUrl: r.original_url,
    topics: r.topics,
    isSample: r.is_sample,
  };
}
