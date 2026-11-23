import { cn } from '../../utils/cn.js';

export function Card({ className, children, ...props }) {
  return (
    <section className={cn('surface', className)} {...props}>
      {children}
    </section>
  );
}

export function CardHeader({ title, description, action, className, icon: Icon }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0">
          {title ? <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2> : null}
          {description ? <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
