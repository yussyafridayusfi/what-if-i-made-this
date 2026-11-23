// Research pipeline: understand → discover sources → collect → dedupe → classify → topics → report.
// Real mode collects from public sources via connectors; sample mode uses synthetic, labeled data.

import { createHash, randomUUID } from 'node:crypto';
import type {
  AnalysisResult,
  AnalysisStep,
  AnswerLanguagePreference,
  Category,
  DataMode,
  Evidence,
  Language,
  Methodology,
  ProgressDetail,
  SourceStatusInfo,
} from '@insightly/shared';
import { config } from '../config.js';
import { getReportGenerator } from './ai/provider.js';
import { aggregate, type Aggregates } from './aggregate.js';
import { LexiconSentimentAnalyzer } from './analysis/lexiconAnalyzer.js';
import { detectCategory, detectLanguage, extractSubjects, extractYoutubeVideoId, mentionsApp } from './categoryDetector.js';
import { discoverAndCollect, type DiscoveryOptions } from './discovery.js';
import { MockSentimentAnalyzer } from './mock/mockSentiment.js';
import { MockSourceProvider } from './mock/mockSourceProvider.js';
import { sampleNotice, TemplateReportGenerator } from './report/templateReport.js';
import type { ClassifiedReview, CollectedSource, CollectionResult, ReportGenerator, ResearchRequest, SentimentAnalyzer } from './types.js';

export const PIPELINE_STEPS: AnalysisStep[] = [
  { key: 'understand', label: 'Understanding your question' },
  { key: 'sources', label: 'Finding relevant sources' },
  { key: 'collect', label: 'Collecting public opinions' },
  { key: 'dedupe', label: 'Removing duplicates' },
  { key: 'sentiment', label: 'Analyzing sentiment' },
  { key: 'topics', label: 'Extracting topics' },
  { key: 'report', label: 'Writing research summary' },
];

const PRONOUN_SUBJECT = /^(it|this|that|them|they|this one|that one|ini|itu|dia|mereka)$/i;

/** True when the extracted subject is only a pronoun, e.g. "What are the complaints about it?". */
export function isPronounSubject(subjects: string[]): boolean {
  return subjects.length === 1 && PRONOUN_SUBJECT.test(subjects[0].trim());
}

export function buildRequest(
  question: string,
  answerPreference: AnswerLanguagePreference = 'auto',
  overrides?: { category?: Category; subjects?: string[] },
): ResearchRequest {
  const youtubeVideoId = extractYoutubeVideoId(question);
  // Keep URLs out of subject extraction.
  const textOnly = question.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim();
  const questionLanguage = detectLanguage(textOnly || question);
  const answerLanguage: Language = answerPreference === 'auto' ? questionLanguage : answerPreference;
  const extracted = extractSubjects(textOnly || question);
  let subjects = overrides?.subjects?.length ? overrides.subjects : extracted.subjects;
  if (!overrides?.subjects?.length && mentionsApp(question)) {
    // "the Gojek app" / "aplikasi Gojek" → "Gojek" (the App Store connector is chosen via mentionsApp).
    subjects = subjects.map((s) => s.replace(/\b(app|apps|aplikasi|apk)\b/gi, '').replace(/\s+/g, ' ').trim() || s);
  }
  if (youtubeVideoId && !overrides?.subjects?.length && (subjects.length === 0 || subjects[0].length < 3)) {
    subjects = [questionLanguage === 'id' ? 'Video YouTube ini' : 'This YouTube video'];
  }
  return {
    question,
    category: overrides?.category ?? (youtubeVideoId ? 'youtube' : detectCategory(question)),
    subjects,
    isComparison: subjects.length > 1,
    questionLanguage,
    answerLanguage,
    mentionsApp: mentionsApp(question),
    youtubeVideoId,
  };
}

export function contentHash(subject: string | null, content: string): string {
  const normalized = `${(subject ?? '').toLowerCase()}|${content.toLowerCase().replace(/\s+/g, ' ').trim()}`;
  return createHash('sha256').update(normalized).digest('hex').slice(0, 32);
}

export interface PipelineSource extends CollectedSource {
  id: string;
}

export interface PipelineReview extends ClassifiedReview {
  sourceId: string;
}

export interface PipelineOutput {
  sources: PipelineSource[];
  reviews: PipelineReview[];
  result: AnalysisResult;
}

export interface PipelineHooks {
  /** Called before each step starts. `progress` is 0–100. */
  onStep?: (step: AnalysisStep, progress: number) => Promise<void> | void;
  /** Live per-source status during collection. */
  onSourceProgress?: (detail: ProgressDetail) => Promise<void> | void;
  /** Artificial delay per step (ms). Only used in sample mode so progress is visible. */
  stepDelayMs?: number;
  dataMode?: DataMode;
  /** Overrides for tests. */
  collect?: (request: ResearchRequest) => Promise<CollectionResult>;
  discovery?: DiscoveryOptions;
  analyzer?: SentimentAnalyzer;
  report?: ReportGenerator;
  minRecords?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function excerpt(text: string, max = 240): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30))}…`;
}

/** Pick 1–2 representative records for each of the top positive and negative topics. */
export function buildEvidence(reviews: PipelineReview[], agg: Aggregates, sources: PipelineSource[]): Evidence[] {
  const nameById = new Map(sources.map((s) => [s.id, s.name]));
  const used = new Set<string>(); // never reuse the same record for two topics
  const pick = (topic: string, polarity: 'positive' | 'negative') =>
    reviews
      .filter((r) => r.sentiment === polarity && r.topics.includes(topic) && r.content.length >= 20 && !used.has(r.contentHash))
      .sort((a, b) => (polarity === 'positive' ? b.sentimentScore - a.sentimentScore : a.sentimentScore - b.sentimentScore) || a.content.length - b.content.length)
      .slice(0, 2)
      .map((r) => (used.add(r.contentHash), r))
      .map((r) => ({
        contentHash: r.contentHash,
        excerpt: excerpt(r.content),
        sourceName: nameById.get(r.sourceId) ?? 'Unknown source',
        url: r.originalUrl,
        language: r.language,
      }));
  return [
    ...agg.positiveTopics.slice(0, 3).map((t) => ({ topic: t.topic, polarity: 'positive' as const, quotes: pick(t.topic, 'positive') })),
    ...agg.negativeTopics.slice(0, 3).map((t) => ({ topic: t.topic, polarity: 'negative' as const, quotes: pick(t.topic, 'negative') })),
  ].filter((e) => e.quotes.length > 0);
}

function toStatusInfo(s: PipelineSource): SourceStatusInfo {
  return {
    connectorId: s.connectorId,
    name: s.name,
    homepage: s.homepage,
    accessMethod: s.status === 'unsupported' ? null : s.accessMethod,
    status: s.status,
    reason: s.statusReason,
    recordCount: s.recordCount,
    queryUrl: s.url,
    collectedAt: s.collectedAt,
  };
}

function buildLimitations(lang: Language, isSample: boolean, statuses: SourceStatusInfo[], analyzer: SentimentAnalyzer): string[] {
  const id = lang === 'id';
  if (isSample) {
    return id
      ? [
          'Ini adalah DATA CONTOH yang dibuat untuk demonstrasi. Data ini tidak mencerminkan opini publik yang sebenarnya.',
          'Sumber yang ditampilkan adalah placeholder ("Sample …") dan ulasannya sintetis, bukan kutipan dari orang sungguhan.',
          'Label sentimen dan topik berasal dari template data contoh, bukan analisis sungguhan.',
        ]
      : [
          'This is SAMPLE DATA generated for demonstration. It does not reflect real public opinion.',
          'Sources shown are placeholders ("Sample …") and the reviews are synthetic, not quotes from real people.',
          'Sentiment and topic labels come from the sample templates, not from real analysis.',
        ];
  }
  const used = statuses.filter((s) => s.status === 'collected').map((s) => s.name);
  const unavailable = statuses.filter((s) => s.status === 'unsupported').map((s) => s.name);
  const skipped = statuses.filter((s) => s.status === 'skipped').map((s) => s.name);
  const out: string[] = [];
  out.push(
    id
      ? `Hanya sumber yang dapat diakses melalui API resmi atau feed publik yang digunakan${used.length ? `: ${used.join(', ')}` : ''}.`
      : `Only sources reachable through official APIs or public feeds were used${used.length ? `: ${used.join(', ')}` : ''}.`,
  );
  if (unavailable.length) {
    out.push(
      id
        ? `Platform seperti ${unavailable.join(', ')} tidak disertakan karena tidak menyediakan akses yang diizinkan (lihat rincian sumber).`
        : `Platforms such as ${unavailable.join(', ')} are not included because they offer no permitted access (see the source breakdown).`,
    );
  }
  if (skipped.length) {
    out.push(
      id ? `Sumber yang belum dikonfigurasi dilewati: ${skipped.join(', ')}.` : `Sources skipped because they are not configured: ${skipped.join(', ')}.`,
    );
  }
  out.push(
    id
      ? `Sentimen diperkirakan secara otomatis (${analyzer.id}); sarkasme, bahasa gaul, dan opini campuran bisa salah diklasifikasikan.`
      : `Sentiment is estimated automatically (${analyzer.id}); sarcasm, slang and mixed opinions can be misclassified.`,
  );
  out.push(
    id
      ? `Setiap sumber dibatasi maksimal ${config.maxRecordsPerSource} catatan, dan orang yang menulis online belum tentu mewakili semua pengguna.`
      : `Each source is capped at ${config.maxRecordsPerSource} records, and people who post online are not a representative sample of everyone.`,
  );
  return out;
}

export async function runPipeline(request: ResearchRequest, hooks: PipelineHooks = {}): Promise<PipelineOutput> {
  const dataMode = hooks.dataMode ?? config.dataMode;
  const isSampleMode = dataMode === 'sample';
  const analyzer = hooks.analyzer ?? (isSampleMode ? new MockSentimentAnalyzer() : new LexiconSentimentAnalyzer());
  const reporter = hooks.report ?? (isSampleMode ? new TemplateReportGenerator() : getReportGenerator());
  const delay = isSampleMode ? hooks.stepDelayMs ?? 0 : 0;
  const minRecords = hooks.minRecords ?? config.minRecords;

  const step = async (index: number) => {
    const s = PIPELINE_STEPS[index];
    await hooks.onStep?.(s, Math.round((index / PIPELINE_STEPS.length) * 100));
    if (delay > 0) await sleep(delay);
  };

  await step(0); // understand — request already parsed by buildRequest
  await step(1); // sources
  await step(2); // collect
  const collected: CollectionResult = hooks.collect
    ? await hooks.collect(request)
    : isSampleMode
      ? await new MockSourceProvider().collect(request)
      : await discoverAndCollect(request, { ...hooks.discovery, onProgress: hooks.onSourceProgress });

  const sources: PipelineSource[] = collected.sources.map((s) => ({ ...s, id: randomUUID() }));
  const idByKey = new Map(sources.map((s) => [s.key, s.id]));

  await step(3); // dedupe (same text, or same external id, counted once)
  const seenHashes = new Set<string>();
  const seenIds = new Set<string>();
  const unique: (CollectionResult['reviews'][number] & { contentHash: string })[] = [];
  for (const review of collected.reviews) {
    const hash = contentHash(review.subject, review.content);
    if (seenHashes.has(hash) || (review.externalId && seenIds.has(review.externalId))) continue;
    seenHashes.add(hash);
    if (review.externalId) seenIds.add(review.externalId);
    unique.push({ ...review, contentHash: hash });
  }
  const duplicatesRemoved = collected.reviews.length - unique.length;

  await step(4); // sentiment
  const reviews: PipelineReview[] = [];
  for (const review of unique) {
    const classified = await analyzer.classify(review, request);
    reviews.push({ ...review, ...classified, sourceId: idByKey.get(review.sourceKey)! });
  }

  await step(5); // topics
  const aggregates = aggregate(
    reviews,
    sources.filter((s) => s.status === 'collected').map((s) => ({ id: s.id, name: s.name, kind: s.kind })),
    request.subjects,
    duplicatesRemoved,
  );
  const evidence = buildEvidence(reviews, aggregates, sources);
  const sourceStatuses = sources.map(toStatusInfo);
  const isSample = reviews.length > 0 ? reviews.every((r) => r.isSample) : isSampleMode;
  const insufficientData = reviews.length < minRecords;
  const limitations = buildLimitations(request.answerLanguage, isSample, sourceStatuses, analyzer);

  await step(6); // report
  const answer = await reporter.generate({
    request,
    aggregates,
    dataMode,
    isSample,
    insufficientData,
    sourceStatuses,
    limitations,
    evidence,
  });

  const dated = reviews.map((r) => r.publishedAt).filter((d): d is string => Boolean(d)).sort();
  const rated = reviews.filter((r) => r.rating !== null);
  const id = request.answerLanguage === 'id';
  const methodology: Methodology = {
    recordsCollected: collected.reviews.length,
    recordsAnalyzed: reviews.length,
    duplicatesRemoved,
    ratedRecords: rated.length,
    sourcesUsed: sourceStatuses.filter((s) => s.status === 'collected').map((s) => s.name),
    sourcesNotUsed: sourceStatuses.filter((s) => s.status !== 'collected').length,
    dateRange: dated.length ? { from: dated[0], to: dated[dated.length - 1] } : null,
    sentimentMethod: analyzer.description,
    ratingNote: id
      ? `Rating bintang hanya tersedia dari sumber yang menyediakannya (${rated.length} catatan) dan dinormalisasi ke skala 5. Sentimen diklasifikasikan dari teks setiap catatan — keduanya bisa berbeda (mis. rating 5★ dengan keluhan).`
      : `Star ratings come only from sources that provide them (${rated.length} records) and are normalized to a 5-point scale. Sentiment is classified from the text of every record — the two can disagree (e.g. a 5★ rating with a complaint).`,
    limitations,
    collectedAt: new Date().toISOString(),
  };

  const { overallTopics: _overall, ...rest } = aggregates;
  const result: AnalysisResult = {
    ...rest,
    dataMode,
    isSample,
    sampleNotice: isSample ? sampleNotice(request.answerLanguage) : '',
    category: request.category,
    evidence,
    sourceStatuses,
    methodology,
    insufficientData,
    answer,
    generatedAt: new Date().toISOString(),
  };

  await hooks.onStep?.({ key: 'done', label: 'Done' }, 100);
  return { sources, reviews, result };
}
