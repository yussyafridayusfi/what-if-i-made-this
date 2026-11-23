import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, Search, Star } from 'lucide-react';
import type { ReviewPage, Sentiment } from '@insightly/shared';
import { api, type ReviewFilters } from '../../api/client';
import { CONTENT_TYPE_LABELS, formatDate, hostOf, LANGUAGE_LABELS, SENTIMENT_COLORS, SENTIMENT_LABELS } from '../../lib/format';
import { SampleBadge } from './SampleDataBanner';

const PAGE_SIZE = 10;

function SentimentPill({ sentiment }: { sentiment: Sentiment }) {
  return (
    <span className="chip">
      <span className="h-2 w-2 rounded-full" style={{ background: SENTIMENT_COLORS[sentiment] }} aria-hidden="true" />
      {SENTIMENT_LABELS[sentiment]}
    </span>
  );
}

export default function ReviewExplorer({
  analysisId,
  subjects,
  isSample,
}: {
  analysisId: string;
  subjects: string[];
  isSample: boolean;
}) {
  const [filters, setFilters] = useState<ReviewFilters>({ sort: 'newest', page: 1, pageSize: PAGE_SIZE });
  const [search, setSearch] = useState('');
  const [data, setData] = useState<ReviewPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce the text search.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === search ? f : { ...f, q: search, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getReviews(analysisId, filters)
      .then((page) => {
        if (!cancelled) {
          setData(page);
          setError(null);
        }
      })
      .catch((e) => !cancelled && setError((e as Error).message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [analysisId, filters]);

  const set = (patch: ReviewFilters) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section className="card" aria-labelledby="review-explorer-title">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="review-explorer-title" className="card-title">
          Review explorer
        </h3>
        {isSample && <SampleBadge />}
        {data && <span className="tabular ml-auto text-xs text-[var(--text-muted)]">{data.total} matching reviews</span>}
      </div>

      {/* Filters: one row above the list */}
      <div className="mt-4 flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            className="input pl-9"
            placeholder="Search review text…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search reviews"
          />
        </div>
        <select className="input w-auto" value={filters.sentiment ?? ''} onChange={(e) => set({ sentiment: e.target.value || undefined })} aria-label="Sentiment">
          <option value="">All sentiment</option>
          <option value="positive">Positive</option>
          <option value="neutral">Neutral</option>
          <option value="negative">Negative</option>
        </select>
        <select className="input w-auto" value={filters.language ?? ''} onChange={(e) => set({ language: e.target.value || undefined })} aria-label="Language">
          <option value="">All languages</option>
          <option value="en">English</option>
          <option value="id">Indonesian</option>
        </select>
        <select
          className="input w-auto"
          value={filters.contentType ?? ''}
          onChange={(e) => set({ contentType: e.target.value || undefined })}
          aria-label="Type"
        >
          <option value="">All types</option>
          <option value="review">Reviews</option>
          <option value="comment">Comments</option>
          <option value="discussion">Discussion posts</option>
        </select>
        <select className="input w-auto" value={filters.source ?? ''} onChange={(e) => set({ source: e.target.value || undefined })} aria-label="Source">
          <option value="">All sources</option>
          {data?.sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {subjects.length > 1 && (
          <select className="input w-auto" value={filters.subject ?? ''} onChange={(e) => set({ subject: e.target.value || undefined })} aria-label="Subject">
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}
        <select className="input w-auto" value={filters.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="rating_high">Highest rating</option>
          <option value="rating_low">Lowest rating</option>
        </select>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className={`mt-4 space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
        {!data && loading && (
          <div className="flex justify-center py-8 text-[var(--text-muted)]">
            <Loader2 className="animate-spin" />
          </div>
        )}
        {data && data.items.length === 0 && <p className="muted py-6 text-center text-sm">No reviews match these filters.</p>}
        {data?.items.map((r) => (
          <article key={r.id} className="rounded-xl border border-black/5 p-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <SentimentPill sentiment={r.sentiment} />
              {r.rating !== null && (
                <span className="chip tabular" aria-label={`Rating ${r.rating} of ${r.ratingScale}`}>
                  <Star size={11} className="fill-current" aria-hidden="true" /> {r.rating}/{r.ratingScale}
                </span>
              )}
              <span className="chip muted">{CONTENT_TYPE_LABELS[r.contentType]}</span>
              <span className="chip muted">{LANGUAGE_LABELS[r.language]}</span>
              {subjects.length > 1 && r.subject && <span className="chip muted">{r.subject}</span>}
              {r.isSample && <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">synthetic</span>}
            </div>
            {r.title && <p className="mt-2 text-sm font-medium">{r.title}</p>}
            {/* Original text, shown as collected */}
            <p className="mt-1.5 line-clamp-[12] whitespace-pre-wrap text-sm leading-relaxed" lang={r.language}>
              {r.content}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              <span>{r.sourceName}</span>
              <span>{r.author ?? 'Anonymous'}</span>
              <span>{formatDate(r.publishedAt)}</span>
              {r.topics.length > 0 && <span>Topics: {r.topics.join(', ')}</span>}
              {r.originalUrl ? (
                <a
                  href={r.originalUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 text-brand-600 hover:underline dark:text-brand-300"
                >
                  Open on {hostOf(r.originalUrl) ?? r.sourceName} <ExternalLink size={11} />
                </a>
              ) : (
                <span title={r.isSample ? 'Sample reviews have no original source link' : 'The source did not provide a link'}>No source link</span>
              )}
            </div>
          </article>
        ))}
      </div>

      {data && data.total > data.pageSize && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button className="btn-ghost px-3" disabled={filters.page === 1} onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}>
            <ChevronLeft size={16} /> Previous
          </button>
          <span className="tabular text-xs text-[var(--text-muted)]">
            Page {data.page} of {totalPages}
          </span>
          <button
            className="btn-ghost px-3"
            disabled={data.page >= totalPages}
            onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}
