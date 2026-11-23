// Automatic source discovery: rank connectors by relevance to the question, skip ones that are
// not configured (and say so), run the rest in parallel with timeouts and record caps, and
// report a status for every candidate — including well-known platforms we cannot use.

import type { ProgressDetail, SourceStatus } from '@insightly/shared';
import { config } from '../config.js';
import { detectRecordLanguage } from './categoryDetector.js';
import { HttpError, publicUrl } from './connectors/http.js';
import { isMostlyLatin } from './connectors/text.js';
import { CONNECTORS, UNSUPPORTED_SOURCES } from './connectors/registry.js';
import type { ConnectorRecord, SourceConnector, UnsupportedSource } from './connectors/types.js';
import type { CollectedReview, CollectedSource, CollectionResult, ResearchRequest } from './types.js';

export const MIN_RELEVANCE = 0.15;

export interface DiscoveryOptions {
  connectors?: SourceConnector[];
  unsupported?: UnsupportedSource[];
  fetch?: typeof fetch;
  limitPerSource?: number;
  timeoutMs?: number;
  onProgress?: (detail: ProgressDetail) => void | Promise<void>;
}

export interface RankedConnector {
  connector: SourceConnector;
  relevance: number;
}

export function rankConnectors(request: ResearchRequest, connectors: SourceConnector[] = CONNECTORS): RankedConnector[] {
  return connectors
    .map((connector) => ({ connector, relevance: connector.relevance(request) }))
    .filter((r) => r.relevance >= MIN_RELEVANCE)
    .sort((a, b) => b.relevance - a.relevance);
}

export function describeError(err: unknown): string {
  if (err instanceof HttpError) {
    if (err.status === 401 || err.status === 403) return `Access denied by the source (HTTP ${err.status}); check the API credentials.`;
    if (err.status === 429) return 'Rate limited by the source; try again later.';
    if (err.status >= 500) return `The source returned a server error (HTTP ${err.status}).`;
    return `The source rejected the request (HTTP ${err.status}).`;
  }
  if (err instanceof Error && (err.name === 'AbortError' || /aborted/i.test(err.message))) return 'Timed out while collecting.';
  if (err instanceof Error && /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(err.message)) {
    return 'Could not reach the source (network error).';
  }
  return 'Unexpected error while collecting from this source.';
}

function toReview(connector: SourceConnector, subject: string, record: ConnectorRecord, collectedAt: string): CollectedReview {
  return {
    sourceKey: connector.id,
    subject,
    author: record.author,
    title: record.title,
    content: record.content,
    contentType: record.contentType,
    externalId: record.externalId,
    language: record.language ?? detectRecordLanguage(`${record.title ?? ''} ${record.content}`),
    rating: record.rating,
    ratingScale: record.ratingScale,
    publishedAt: record.publishedAt,
    collectedAt,
    originalUrl: record.url,
    isSample: false,
  };
}

export async function discoverAndCollect(request: ResearchRequest, options: DiscoveryOptions = {}): Promise<CollectionResult> {
  const fetchImpl = options.fetch ?? fetch;
  const limit = options.limitPerSource ?? config.maxRecordsPerSource;
  const timeoutMs = options.timeoutMs ?? config.sourceTimeoutMs;
  const ranked = rankConnectors(request, options.connectors ?? CONNECTORS);
  const unsupported = (options.unsupported ?? UNSUPPORTED_SOURCES).filter((u) => u.categories.includes(request.category));

  const sources: CollectedSource[] = ranked.map(({ connector }) => ({
    key: connector.id,
    connectorId: connector.id,
    name: connector.name,
    kind: connector.kind,
    homepage: connector.homepage,
    accessMethod: connector.accessMethod,
    url: null,
    isSample: false,
    hasRatings: connector.hasRatings,
    status: connector.isConfigured() ? 'empty' : 'skipped',
    statusReason: connector.isConfigured() ? null : `Not configured: set ${connector.requiredEnv.join(', ')} to enable.`,
    recordCount: 0,
    collectedAt: null,
  }));

  const states = new Map<string, { state: ProgressDetail['sources'][number]['state']; reason: string | null }>(
    sources.map((s) => [s.key, { state: s.status === 'skipped' ? 'skipped' : 'pending', reason: s.statusReason }]),
  );

  const emit = async () => {
    if (!options.onProgress) return;
    await options.onProgress({
      sources: sources.map((s) => ({
        connectorId: s.connectorId,
        name: s.name,
        state: states.get(s.key)!.state,
        recordCount: s.recordCount,
        reason: states.get(s.key)!.reason,
      })),
    });
  };
  await emit();

  const reviews: CollectedReview[] = [];
  const perSubject = Math.max(5, Math.floor(limit / Math.max(1, request.subjects.length)));

  await Promise.all(
    ranked.map(async ({ connector }) => {
      const source = sources.find((s) => s.key === connector.id)!;
      if (source.status === 'skipped') return;

      states.set(source.key, { state: 'running', reason: null });
      await emit();

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const notes: string[] = [];
      const urls: string[] = [];
      let status: SourceStatus = 'empty';
      try {
        for (const subject of request.subjects) {
          const result = await connector.collect(request, subject, { limit: perSubject, signal: controller.signal, fetch: fetchImpl });
          const collectedAt = new Date().toISOString();
          const supported = result.records.filter((r) => isMostlyLatin(`${r.title ?? ''} ${r.content}`));
          const skippedLanguage = result.records.length - supported.length;
          for (const record of supported) reviews.push(toReview(connector, subject, record, collectedAt));
          source.recordCount += supported.length;
          if (skippedLanguage > 0) notes.push(`${skippedLanguage} records in languages other than English/Indonesian were skipped.`);
          if (result.queryUrl) urls.push(publicUrl(result.queryUrl));
          if (result.note) notes.push(request.subjects.length > 1 ? `${subject}: ${result.note}` : result.note);
        }
        status = source.recordCount > 0 ? 'collected' : 'empty';
        source.statusReason = status === 'empty' ? notes.join(' ') || 'No matching public records found.' : notes.join(' ') || null;
      } catch (err) {
        status = source.recordCount > 0 ? 'collected' : 'failed';
        const reason = describeError(err);
        source.statusReason = source.recordCount > 0 ? `Partially collected. ${reason}` : reason;
        console.warn(`[discovery] ${connector.id} failed:`, err instanceof Error ? err.message : err);
      } finally {
        clearTimeout(timer);
      }
      source.status = status;
      source.url = urls[0] ?? null;
      source.collectedAt = new Date().toISOString();
      states.set(source.key, { state: status, reason: source.statusReason });
      await emit();
    }),
  );

  for (const u of unsupported) {
    sources.push({
      key: u.id,
      connectorId: u.id,
      name: u.name,
      kind: 'not supported',
      homepage: u.homepage,
      accessMethod: 'public_page',
      url: null,
      isSample: false,
      hasRatings: false,
      status: 'unsupported',
      statusReason: u.reason,
      recordCount: 0,
      collectedAt: null,
    });
  }

  const order: Record<SourceStatus, number> = { collected: 0, empty: 1, failed: 2, skipped: 3, unsupported: 4 };
  sources.sort((a, b) => order[a.status] - order[b.status] || b.recordCount - a.recordCount);
  return { sources, reviews };
}
