import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import type { Methodology as MethodologyData } from '@insightly/shared';
import { formatDate } from '../../lib/format';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-[var(--text-secondary)]">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function Methodology({ data }: { data: MethodologyData }) {
  return (
    <section className="card" aria-labelledby="methodology-title">
      <h3 id="methodology-title" className="card-title">
        Research methodology
      </h3>
      <dl className="mt-3 divide-y divide-black/5 dark:divide-white/10">
        <Row label="Records">
          <span className="tabular">
            {data.recordsAnalyzed} analyzed of {data.recordsCollected} collected
            {data.duplicatesRemoved ? ` (${data.duplicatesRemoved} duplicates removed)` : ''}
          </span>
        </Row>
        <Row label="Sources used">{data.sourcesUsed.length ? data.sourcesUsed.join(', ') : 'None'}</Row>
        <Row label="Date range">
          {data.dateRange ? `${formatDate(data.dateRange.from)} – ${formatDate(data.dateRange.to)}` : 'Publication dates not available'}
        </Row>
        <Row label="Collected">{formatDate(data.collectedAt, true)}</Row>
        <Row label="Sentiment">{data.sentimentMethod}</Row>
        <Row label="Ratings vs sentiment">{data.ratingNote}</Row>
      </dl>
      <div className="mt-4 rounded-xl bg-amber-50 p-4 dark:bg-amber-400/10">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <CircleAlert size={15} className="text-[var(--text-secondary)]" /> Limitations
        </h4>
        <ul className="space-y-1.5 text-sm leading-relaxed">
          {data.limitations.map((l) => (
            <li key={l} className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
              <span>{l}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
