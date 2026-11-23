import { FlaskConical } from 'lucide-react';

export function SampleBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`chip border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-200 ${className}`}
      title="Synthetic data generated for demonstration — not real-world findings"
    >
      <FlaskConical size={12} aria-hidden="true" /> Sample data
    </span>
  );
}

export default function SampleDataBanner({ notice }: { notice?: string }) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-100"
    >
      <FlaskConical size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <strong className="font-semibold">Sample data — not real-world findings.</strong>{' '}
        {notice?.replace(/^(sample data|data contoh)\s*—\s*/i, '') ??
          'Every review, source, and number on this page is synthetic and was generated for demonstration.'}
      </div>
    </div>
  );
}
