import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, RotateCcw, SearchX, Sparkles } from 'lucide-react';
import type { Analysis } from '@insightly/shared';
import { CATEGORY_LABELS } from '../../lib/format';
import ResearchProgress from './ResearchProgress';
import SentimentBar from '../analysis/SentimentBar';
import { SampleBadge } from '../analysis/SampleDataBanner';

export default function AnalysisMessageCard({ analysis, onRetry }: { analysis: Analysis; onRetry: (id: string) => void }) {
  if (analysis.status === 'queued' || analysis.status === 'processing') {
    return <ResearchProgress analysis={analysis} />;
  }

  if (analysis.status === 'failed' || !analysis.result) {
    return (
      <div className="card border-red-300 dark:border-red-400/40">
        <div className="flex items-center gap-2 text-sm font-medium text-red-700 dark:text-red-300">
          <AlertTriangle size={16} /> Research failed
        </div>
        <p className="muted mt-1 text-sm">{analysis.error ?? 'Something went wrong while processing this question.'}</p>
        <button className="btn-ghost mt-3 px-3" onClick={() => onRetry(analysis.id)}>
          <RotateCcw size={14} /> Retry
        </button>
      </div>
    );
  }

  const { result } = analysis;
  const a = result.answer;
  const used = result.methodology.sourcesUsed;
  const unit = result.isSample ? 'sample reviews' : 'public records';

  return (
    <div className="card">
      <div className="flex flex-wrap items-center gap-2">
        {result.insufficientData ? (
          <SearchX size={16} className="text-[var(--text-secondary)]" aria-hidden="true" />
        ) : (
          <Sparkles size={16} className="text-brand-600 dark:text-brand-300" aria-hidden="true" />
        )}
        <span className="text-sm font-semibold">{a.verdict}</span>
        <span className="chip muted">{CATEGORY_LABELS[result.category]}</span>
        {result.isSample && <SampleBadge />}
      </div>
      <p className="mt-3 text-[15px] leading-relaxed">{a.directAnswer}</p>
      {!result.insufficientData && <p className="muted mt-2 text-sm leading-relaxed">{a.summary}</p>}
      {!result.insufficientData && (
        <div className="mt-4">
          <SentimentBar percent={result.sentimentPercent} counts={result.sentiment} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="tabular text-xs text-[var(--text-muted)]">
          {result.totalReviews} {unit}
          {used.length > 0 ? ` · ${used.join(', ')}` : ''}
        </span>
        <Link to={`/analysis/${analysis.id}`} className="btn-primary">
          {result.insufficientData ? 'See sources checked' : 'View full analysis'} <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
