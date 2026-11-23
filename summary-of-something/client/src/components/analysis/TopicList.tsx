import type { TopicStat } from '@insightly/shared';

/** Single-series horizontal bars with direct labels. Share = % of reviews of that polarity mentioning the topic. */
export default function TopicList({
  title,
  topics,
  color,
  emptyText,
  polarity,
}: {
  title: string;
  topics: TopicStat[];
  color: string;
  emptyText: string;
  polarity: 'positive' | 'negative';
}) {
  const max = Math.max(...topics.map((t) => t.share), 1);
  return (
    <div className="card">
      <h3 className="card-title">{title}</h3>
      <p className="mt-0.5 text-xs text-[var(--text-muted)]">Share of {polarity} reviews mentioning each topic</p>
      {topics.length === 0 ? (
        <p className="muted mt-4 text-sm">{emptyText}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {topics.map((t) => (
            <li key={t.topic} title={`${t.topic}: ${t.count} reviews (${t.share}%)`}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate">{t.topic}</span>
                <span className="tabular shrink-0 text-xs text-[var(--text-secondary)]">
                  {t.share}% · {t.count}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-black/5 dark:bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${(t.share / max) * 100}%`, background: color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
