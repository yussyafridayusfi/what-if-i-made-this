import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from './Button.jsx';
import { cn } from '../../utils/cn.js';

export function ErrorAlert({ title = 'Something went wrong', message, code, onRetry, action, className }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100',
        className,
      )}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          {message ? <p className="mt-1 leading-relaxed opacity-90">{message}</p> : null}
          {code ? <p className="mt-2 font-mono text-[11px] uppercase tracking-wide opacity-60">{code}</p> : null}
          {action ? <div className="mt-3">{action}</div> : null}
        </div>
        {onRetry ? (
          <Button variant="ghost" size="sm" onClick={onRetry} className="text-rose-900 hover:bg-rose-100 dark:text-rose-100 dark:hover:bg-rose-900/40">
            <RotateCcw className="h-3.5 w-3.5" /> Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
}
