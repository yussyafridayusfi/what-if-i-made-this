import { cn } from '../../utils/cn.js';

const tones = {
  neutral: 'badge-neutral',
  success: 'badge-success',
  warning: 'badge-warning',
  danger: 'badge-danger',
  brand: 'badge-brand',
};

export function Badge({ tone = 'neutral', className, children }) {
  return <span className={cn(tones[tone] || tones.neutral, className)}>{children}</span>;
}

const statusMap = {
  success: { tone: 'success', label: 'Success' },
  completed: { tone: 'success', label: 'Completed' },
  partial: { tone: 'warning', label: 'Partial' },
  error: { tone: 'danger', label: 'Failed' },
  failed: { tone: 'danger', label: 'Failed' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
  running: { tone: 'brand', label: 'Running' },
  cancelling: { tone: 'warning', label: 'Cancelling' },
  pending: { tone: 'neutral', label: 'Pending' },
  skipped: { tone: 'neutral', label: 'Skipped' },
  ok: { tone: 'success', label: 'OK' },
  expired: { tone: 'danger', label: 'Expired' },
  awaiting_confirmation: { tone: 'warning', label: 'Awaiting you' },
  verifying: { tone: 'brand', label: 'Verifying' },
  starting: { tone: 'brand', label: 'Starting' },
};

export function StatusBadge({ status, className }) {
  const config = statusMap[status] || { tone: 'neutral', label: String(status || 'Unknown') };
  return (
    <Badge tone={config.tone} className={className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
      {config.label}
    </Badge>
  );
}
