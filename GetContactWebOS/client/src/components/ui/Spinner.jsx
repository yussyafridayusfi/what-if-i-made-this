import { LoaderCircle } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span className={cn('inline-flex items-center justify-center', className)} role="status" aria-label={label}>
      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
    </span>
  );
}
