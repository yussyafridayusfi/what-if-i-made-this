// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Payload = any;

interface Props {
  active?: boolean;
  payload?: { payload: Payload }[];
  label?: string;
  format: (row: Payload) => { label: string; value: string; color?: string }[];
  title?: (row: Payload) => string;
}

/** Shared Recharts tooltip: text uses ink tokens; a small swatch carries series identity. */
export default function ChartTooltip({ active, payload, label, format, title }: Props) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-black/10 bg-[var(--surface-1)] px-3 py-2 text-xs shadow-md dark:border-white/15">
      <div className="mb-1 font-medium">{title ? title(row) : label}</div>
      {format(row).map((line) => (
        <div key={line.label} className="flex items-center gap-2">
          {line.color && <span className="h-2 w-2 rounded-sm" style={{ background: line.color }} />}
          <span className="text-[var(--text-secondary)]">{line.label}</span>
          <span className="tabular ml-auto pl-3 font-medium">{line.value}</span>
        </div>
      ))}
    </div>
  );
}
