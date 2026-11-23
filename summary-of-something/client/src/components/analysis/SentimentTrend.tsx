import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@insightly/shared';
import ChartTooltip from './ChartTooltip';

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' });
}

/** Monthly record counts stacked by sentiment (one axis: number of records). */
export default function SentimentTrend({ trend }: { trend: TrendPoint[] }) {
  const data = trend.map((p) => ({ ...p, label: monthLabel(p.month) }));
  return (
    <div className="card">
      <h3 className="card-title">Sentiment over time</h3>
      <p className="mt-0.5 text-xs text-[var(--text-muted)]">Dated records per month, by sentiment</p>
      <div className="mt-4 h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--axis)' }} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} minTickGap={12} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: 'var(--grid)', opacity: 0.5 }}
              content={
                <ChartTooltip
                  title={(r) => r.label}
                  format={(r) => [
                    { label: 'Positive', value: String(r.positive), color: 'var(--positive)' },
                    { label: 'Neutral', value: String(r.neutral), color: 'var(--neutral)' },
                    { label: 'Negative', value: String(r.negative), color: 'var(--negative)' },
                    { label: 'Total', value: String(r.total) },
                  ]}
                />
              }
            />
            <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
            <Bar dataKey="positive" name="Positive" stackId="s" fill="var(--positive)" />
            <Bar dataKey="neutral" name="Neutral" stackId="s" fill="var(--neutral)" />
            <Bar dataKey="negative" name="Negative" stackId="s" fill="var(--negative)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
