// Source connector contract. A connector turns one subject into normalized public records.
// Add a new source by implementing SourceConnector and registering it in registry.ts.

import type { AccessMethod, Category, ContentType, Language } from '@insightly/shared';
import type { ResearchRequest } from '../types.js';

export interface ConnectorRecord {
  externalId: string | null;
  title: string | null;
  /** Original text (plain text, HTML stripped). */
  content: string;
  contentType: ContentType;
  author: string | null;
  rating: number | null;
  ratingScale: number | null;
  publishedAt: string | null;
  url: string | null;
  /** Set only when the source states the language; otherwise it is detected. */
  language?: Language;
}

export interface ConnectorResult {
  records: ConnectorRecord[];
  /** The search / source URL used (keys are stripped before storage). */
  queryUrl: string | null;
  /** Explains an empty result, e.g. "No matching app found". */
  note?: string;
}

export interface ConnectorContext {
  /** Maximum records to return for this subject. */
  limit: number;
  signal: AbortSignal;
  fetch: typeof fetch;
}

export interface SourceConnector {
  readonly id: string;
  readonly name: string;
  readonly homepage: string;
  readonly kind: string;
  readonly accessMethod: AccessMethod;
  readonly contentTypes: ContentType[];
  readonly hasRatings: boolean;
  readonly description: string;
  /** Environment variables needed to enable this connector. */
  readonly requiredEnv: string[];
  isConfigured(): boolean;
  /** 0 = not relevant for this question; higher = more relevant (0–1). */
  relevance(request: ResearchRequest): number;
  collect(request: ResearchRequest, subject: string, ctx: ConnectorContext): Promise<ConnectorResult>;
}

/** A well-known platform we deliberately do not collect from, with the reason shown to users. */
export interface UnsupportedSource {
  id: string;
  name: string;
  homepage: string;
  categories: Category[];
  reason: string;
}
