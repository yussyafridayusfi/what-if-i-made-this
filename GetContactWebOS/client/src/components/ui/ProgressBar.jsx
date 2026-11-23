import { cn } from '../../utils/cn.js';

export function ProgressBar({ value, max = 100, tone = 'brand', className, label }) {
  const percentage = max > 0 ? Math.min(Math.max((value / max) * 100, 0), 100) : 0;
  const tones = {
    brand: 'bg-brand-600',
    amber: 'bg-amber-500',
    rose: 'bg-rose-500',
    emerald: 'bg-emerald-500',
  };
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-300', tones[tone] || tones.brand)}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}
