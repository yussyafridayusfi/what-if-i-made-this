import type { SubjectBreakdown } from '@insightly/shared';
import SentimentBar from './SentimentBar';

export default function SubjectComparison({ subjects }: { subjects: SubjectBreakdown[] }) {
  return (
    <div className="card">
      <h3 className="card-title">Side-by-side comparison</h3>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {subjects.map((s) => (
          <div key={s.subject} className="rounded-xl border border-black/5 p-4 dark:border-white/10">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="truncate font-semibold">{s.subject}</h4>
              <span className="tabular shrink-0 text-xs text-[var(--text-muted)]">
                {s.totalReviews} reviews{s.averageRating !== null ? ` · ${s.averageRating.toFixed(1)}★` : ''}
              </span>
            </div>
            <div className="mt-3">
              <SentimentBar percent={s.sentimentPercent} counts={s.sentiment} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="mb-1 font-medium" style={{ color: 'var(--positive)' }}>
                  Praised
                </div>
                <ul className="muted space-y-0.5">
                  {s.positiveTopics.slice(0, 3).map((t) => (
                    <li key={t.topic}>
                      {t.topic} <span className="tabular text-[var(--text-muted)]">({t.count})</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="mb-1 font-medium" style={{ color: 'var(--negative)' }}>
                  Criticized
                </div>
                <ul className="muted space-y-0.5">
                  {s.negativeTopics.slice(0, 3).map((t) => (
                    <li key={t.topic}>
                      {t.topic} <span className="tabular text-[var(--text-muted)]">({t.count})</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
