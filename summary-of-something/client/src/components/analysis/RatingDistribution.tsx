import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RatingBucket } from '@insightly/shared';
import ChartTooltip from './ChartTooltip';

export default function RatingDistribution({ buckets, average, scale }: { buckets: RatingBucket[]; average: number | null; scale: number | null }) {
  const total = buckets.reduce((n, b) => n + b.count, 0);
  const data = buckets.map((b) => ({ ...b, label: `${b.rating}★` }));
  return (
    <div className="card">
      <h3 className="card-title">Rating distribution</h3>
      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
        {total} rated reviews{average !== null ? ` · average ${average.toFixed(1)} / ${scale}` : ''}
      </p>
      <div className="mt-4 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--axis)' }} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
            <Tooltip
              cursor={{ fill: 'var(--grid)', opacity: 0.5 }}
              content={<ChartTooltip format={(p) => [{ label: 'Reviews', value: `${p.count} (${total ? Math.round((p.count / total) * 100) : 0}%)` }]} />}
            />
            <Bar dataKey="count" fill="var(--bar)" radius={[4, 4, 0, 0]} maxBarSize={40} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
