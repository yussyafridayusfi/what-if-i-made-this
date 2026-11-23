import type { Sentiment, SentimentCounts } from '@insightly/shared';
import { SENTIMENT_COLORS, SENTIMENT_LABELS } from '../../lib/format';

const ORDER: Sentiment[] = ['positive', 'neutral', 'negative'];

/** 100% stacked bar for sentiment share, with a legend that also carries the numbers. */
export default function SentimentBar({
  percent,
  counts,
  height = 12,
  showLegend = true,
}: {
  percent: SentimentCounts;
  counts?: SentimentCounts;
  height?: number;
  showLegend?: boolean;
}) {
  const label = ORDER.map((s) => `${SENTIMENT_LABELS[s]} ${percent[s]}%`).join(', ');
  return (
    <div>
      <div className="flex w-full gap-[2px] overflow-hidden rounded-full" style={{ height }} role="img" aria-label={label}>
        {ORDER.filter((s) => percent[s] > 0).map((s) => (
          <div
            key={s}
            style={{ width: `${percent[s]}%`, background: SENTIMENT_COLORS[s] }}
            title={`${SENTIMENT_LABELS[s]}: ${percent[s]}%${counts ? ` (${counts[s]})` : ''}`}
          />
        ))}
      </div>
      {showLegend && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {ORDER.map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SENTIMENT_COLORS[s] }} aria-hidden="true" />
              <span className="muted">{SENTIMENT_LABELS[s]}</span>
              <span className="tabular font-medium">{percent[s]}%</span>
              {counts && <span className="tabular text-[var(--text-muted)]">({counts[s]})</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
