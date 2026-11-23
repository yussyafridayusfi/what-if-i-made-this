import { ExternalLink } from 'lucide-react';
import type { SourceStat, SourceStatus, SourceStatusInfo } from '@insightly/shared';
import { ACCESS_METHOD_LABELS, formatDate, SOURCE_STATUS_LABELS } from '../../lib/format';
import { toPercent } from '../../lib/percent';
import SentimentBar from './SentimentBar';

const STATUS_STYLE: Record<SourceStatus, string> = {
  collected: 'border-brand-300 bg-brand-50 text-brand-800 dark:border-brand-400/40 dark:bg-brand-500/15 dark:text-brand-100',
  empty: 'muted',
  skipped: 'muted',
  failed: 'border-red-300 bg-red-50 text-red-800 dark:border-red-400/40 dark:bg-red-500/10 dark:text-red-200',
  unsupported: 'muted',
};

/** Every source considered for this analysis — with record counts, links, access method and why any were not used. */
export default function SourceTable({ statuses, stats }: { statuses: SourceStatusInfo[]; stats: SourceStat[] }) {
  const statByName = new Map(stats.map((s) => [s.name, s]));
  return (
    <section className="card" aria-labelledby="sources-title">
      <h3 id="sources-title" className="card-title">
        Sources
      </h3>
      <p className="mt-0.5 text-xs text-[var(--text-muted)]">Every source Insightly considered for this question</p>
      <div className="-mx-5 mt-4 overflow-x-auto px-5">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-black/5 text-xs text-[var(--text-secondary)] dark:border-white/10">
              <th className="py-2 pr-3 font-medium">Source</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 pr-3 text-right font-medium">Records</th>
              <th className="py-2 pr-3 font-medium">Access</th>
              <th className="py-2 font-medium">Collected</th>
            </tr>
          </thead>
          <tbody>
            {statuses.map((s) => {
              const stat = statByName.get(s.name);
              return (
                <tr key={s.connectorId} className="border-b border-black/5 align-top last:border-0 dark:border-white/5">
                  <td className="py-2.5 pr-3">
                    <div className="font-medium">
                      {s.queryUrl || s.homepage ? (
                        <a
                          href={s.queryUrl ?? s.homepage ?? undefined}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 hover:underline"
                          title={s.queryUrl ? 'Open the original search' : 'Open the website'}
                        >
                          {s.name} <ExternalLink size={11} className="text-[var(--text-muted)]" />
                        </a>
                      ) : (
                        s.name
                      )}
                    </div>
                    {s.reason && <div className="mt-0.5 max-w-md text-xs text-[var(--text-muted)]">{s.reason}</div>}
                    {stat && stat.count > 0 && (
                      <div className="mt-1.5 max-w-[220px]">
                        <SentimentBar percent={toPercent(stat.sentiment)} counts={stat.sentiment} height={6} showLegend={false} />
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`chip whitespace-nowrap ${STATUS_STYLE[s.status]}`}>{SOURCE_STATUS_LABELS[s.status]}</span>
                  </td>
                  <td className="tabular py-2.5 pr-3 text-right">
                    {s.recordCount > 0 ? (
                      <>
                        {s.recordCount}
                        {stat && stat.count !== s.recordCount && (
                          <div className="text-[11px] text-[var(--text-muted)]" title="After removing duplicates">
                            {stat.count} unique
                          </div>
                        )}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-[var(--text-secondary)]">
                    {s.accessMethod ? ACCESS_METHOD_LABELS[s.accessMethod] : '—'}
                  </td>
                  <td className="whitespace-nowrap py-2.5 text-xs text-[var(--text-secondary)]">{s.collectedAt ? formatDate(s.collectedAt, true) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
