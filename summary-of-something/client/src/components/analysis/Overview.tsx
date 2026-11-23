import type { AnalysisResult } from '@insightly/shared';
import { CONTENT_TYPE_LABELS, LANGUAGE_LABELS } from '../../lib/format';
import SentimentBar from './SentimentBar';

function Figure({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-xs text-[var(--text-secondary)]">{label}</div>
      <div className="mt-0.5 text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-[var(--text-muted)]">{sub}</div>}
    </div>
  );
}

/** One card for the headline numbers: volume, sentiment split, ratings, and what kind of data it is. */
export default function Overview({ result }: { result: AnalysisResult }) {
  const unit = result.isSample ? 'Sample reviews' : 'Records analyzed';
  const rated = result.methodology.ratedRecords;
  return (
    <section className="card" aria-labelledby="overview-title">
      <h3 id="overview-title" className="card-title">
        Overview
      </h3>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Figure
          label={unit}
          value={result.totalReviews.toLocaleString()}
          sub={result.duplicatesRemoved ? `${result.duplicatesRemoved} duplicates removed` : undefined}
        />
        <Figure label="Sources with data" value={String(result.methodology.sourcesUsed.length)} sub={result.methodology.sourcesUsed.join(', ') || undefined} />
        {result.averageRating !== null ? (
          <Figure label="Average rating" value={`${result.averageRating.toFixed(1)} / ${result.ratingScale}`} sub={`from ${rated} rated records`} />
        ) : (
          <Figure label="Average rating" value="—" sub="No source provided ratings" />
        )}
      </div>

      <div className="mt-5">
        <div className="mb-2 text-xs text-[var(--text-secondary)]">Sentiment of the text</div>
        <SentimentBar percent={result.sentimentPercent} counts={result.sentiment} height={14} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {result.contentTypes.map((c) => (
          <span key={c.contentType} className="chip muted tabular">
            {CONTENT_TYPE_LABELS[c.contentType]}s · {c.count}
          </span>
        ))}
        {result.languages.map((l) => (
          <span key={l.language} className="chip muted tabular">
            {LANGUAGE_LABELS[l.language]} · {l.count}
          </span>
        ))}
      </div>
    </section>
  );
}
