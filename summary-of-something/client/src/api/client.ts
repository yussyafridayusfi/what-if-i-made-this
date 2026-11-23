import type {
  Analysis,
  AnalysisSummary,
  AppSettings,
  ConversationDetail,
  CreateConversationResponse,
  HealthResponse,
  HistoryItem,
  ReviewPage,
  SourcesOverview,
} from '@insightly/shared';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiRequestError('Cannot reach the Insightly API. Is the server running?', 0);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiRequestError(body.error ?? `Request failed (${res.status})`, res.status);
  return body as T;
}

export interface ReviewFilters {
  sentiment?: string;
  language?: string;
  contentType?: string;
  source?: string;
  subject?: string;
  q?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

/** Fill fields added in later versions so analyses saved by older versions still render. */
function normalizeAnalysis<T extends Analysis>(a: T): T {
  const r = a.result as (Analysis['result'] & Record<string, unknown>) | null;
  if (!r) return a;
  const legacy = !r.methodology;
  return {
    ...a,
    result: {
      ...r,
      contentTypes: r.contentTypes ?? [],
      trend: r.trend ?? [],
      evidence: r.evidence ?? [],
      insufficientData: r.insufficientData ?? false,
      sourceStatuses:
        r.sourceStatuses ??
        r.sources.map((s) => ({
          connectorId: s.sourceId,
          name: s.name,
          homepage: null,
          accessMethod: r.isSample ? ('sample' as const) : null,
          status: 'collected' as const,
          reason: null,
          recordCount: s.count,
          queryUrl: null,
          collectedAt: r.generatedAt,
        })),
      methodology: legacy
        ? {
            recordsCollected: r.totalReviews + r.duplicatesRemoved,
            recordsAnalyzed: r.totalReviews,
            duplicatesRemoved: r.duplicatesRemoved,
            ratedRecords: r.ratingDistribution.reduce((n, b) => n + b.count, 0),
            sourcesUsed: r.sources.map((s) => s.name),
            sourcesNotUsed: 0,
            dateRange: null,
            sentimentMethod: r.isSample ? 'Sample mode: labels come from the templates used to generate the synthetic reviews.' : 'Unknown (created by an older version)',
            ratingNote: '',
            limitations: r.answer.limitations,
            collectedAt: r.generatedAt,
          }
        : r.methodology,
    },
  };
}

export const api = {
  health: () => request<HealthResponse>('/health'),
  createConversation: (message: string) =>
    request<CreateConversationResponse>('/conversations', { method: 'POST', body: JSON.stringify({ message }) }),
  getConversation: (id: string) =>
    request<ConversationDetail>(`/conversations/${id}`).then((d) => ({ ...d, analyses: d.analyses.map(normalizeAnalysis) })),
  sendMessage: (id: string, message: string) =>
    request<CreateConversationResponse>(`/conversations/${id}/messages`, { method: 'POST', body: JSON.stringify({ message }) }),
  deleteConversation: (id: string) => request<void>(`/conversations/${id}`, { method: 'DELETE' }),
  getAnalysis: (id: string) => request<Analysis>(`/analyses/${id}`).then(normalizeAnalysis),
  retryAnalysis: (id: string) => request<AnalysisSummary>(`/analyses/${id}/retry`, { method: 'POST' }),
  getReviews: (id: string, filters: ReviewFilters) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== '') params.set(k, String(v));
    return request<ReviewPage>(`/analyses/${id}/reviews?${params.toString()}`);
  },
  sources: () => request<SourcesOverview>('/sources'),
  history: (q?: string) => request<HistoryItem[]>(`/history${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  getSettings: () => request<AppSettings>('/settings'),
  updateSettings: (patch: Partial<AppSettings>) => request<AppSettings>('/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  resetDemo: () => request<{ ok: boolean }>('/demo/reset', { method: 'POST' }),
};
