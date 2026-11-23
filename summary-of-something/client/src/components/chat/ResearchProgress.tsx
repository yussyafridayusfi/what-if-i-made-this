import { AlertCircle, Ban, Check, Circle, Loader2, MinusCircle } from 'lucide-react';
import type { AnalysisSummary, SourceProgressState } from '@insightly/shared';

function SourceStateIcon({ state }: { state: SourceProgressState }) {
  switch (state) {
    case 'running':
      return <Loader2 size={13} className="animate-spin text-brand-600 dark:text-brand-300" aria-label="collecting" />;
    case 'collected':
      return <Check size={13} className="text-brand-600 dark:text-brand-300" aria-label="collected" />;
    case 'failed':
      return <AlertCircle size={13} className="text-red-600 dark:text-red-400" aria-label="failed" />;
    case 'skipped':
    case 'unsupported':
      return <Ban size={13} className="text-[var(--text-muted)]" aria-label="skipped" />;
    case 'empty':
      return <MinusCircle size={13} className="text-[var(--text-muted)]" aria-label="no matches" />;
    default:
      return <Circle size={13} className="text-[var(--text-muted)]" aria-label="waiting" />;
  }
}

/** Step checklist, progress bar, and live per-source status while an analysis runs. */
export default function ResearchProgress({ analysis }: { analysis: AnalysisSummary }) {
  const currentIndex = analysis.status === 'queued' ? -1 : analysis.steps.findIndex((s) => s.label === analysis.currentStep);
  const sources = analysis.progressDetail?.sources ?? [];

  return (
    <div className="card" aria-live="polite">
      <div className="flex items-center gap-2">
        <Loader2 size={16} className="animate-spin text-brand-600 dark:text-brand-300" aria-hidden="true" />
        <span className="text-sm font-medium">{analysis.status === 'queued' ? 'Waiting to start research…' : 'Researching…'}</span>
        <span className="tabular ml-auto text-xs text-[var(--text-muted)]">{analysis.progress}%</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
        <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${Math.max(analysis.progress, 3)}%` }} />
      </div>

      <ol className="mt-4 grid gap-1.5 sm:grid-cols-2">
        {analysis.steps.map((step, i) => {
          const done = currentIndex > i;
          const active = currentIndex === i;
          return (
            <li key={step.key} className={`flex items-center gap-2 text-sm ${done || active ? '' : 'text-[var(--text-muted)]'}`}>
              {done ? (
                <Check size={14} className="text-brand-600 dark:text-brand-300" aria-label="done" />
              ) : active ? (
                <Loader2 size={14} className="animate-spin text-brand-600 dark:text-brand-300" aria-label="in progress" />
              ) : (
                <Circle size={14} aria-label="pending" />
              )}
              <span className={active ? 'font-medium' : ''}>{step.label}</span>
            </li>
          );
        })}
      </ol>

      {sources.length > 0 && (
        <div className="mt-4 border-t border-black/5 pt-3 dark:border-white/10">
          <div className="mb-2 text-xs font-medium text-[var(--text-secondary)]">Sources</div>
          <ul className="space-y-1.5">
            {sources.map((s) => (
              <li key={s.connectorId} className="flex items-start gap-2 text-sm">
                <span className="mt-0.5">
                  <SourceStateIcon state={s.state} />
                </span>
                <span className="font-medium">{s.name}</span>
                <span className="min-w-0 flex-1 truncate text-xs leading-5 text-[var(--text-muted)]" title={s.reason ?? undefined}>
                  {s.state === 'running'
                    ? 'collecting…'
                    : s.state === 'pending'
                      ? 'waiting'
                      : s.state === 'collected'
                        ? `${s.recordCount} records`
                        : s.reason ?? s.state}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
