import { forwardRef } from 'react';
import { cn } from '../../utils/cn.js';

export const Input = forwardRef(function Input(
  { label, hint, error, id, className, required, icon: Icon, ...props },
  ref,
) {
  const inputId = id || props.name;
  return (
    <div>
      {label ? (
        <label className="label-base" htmlFor={inputId}>
          {label} {required ? <span className="text-rose-500">*</span> : null}
        </label>
      ) : null}
      <div className="relative">
        {Icon ? (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        ) : null}
        <input
          ref={ref}
          id={inputId}
          className={cn('input-field', Icon && 'pl-10', error && 'input-error', className)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={hint || error ? `${inputId}-help` : undefined}
          required={required}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${inputId}-help`} className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-help`} className="hint-base">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export function Select({ label, hint, error, id, className, required, children, ...props }) {
  const selectId = id || props.name;
  return (
    <div>
      {label ? (
        <label className="label-base" htmlFor={selectId}>
          {label} {required ? <span className="text-rose-500">*</span> : null}
        </label>
      ) : null}
      <select
        id={selectId}
        className={cn('input-field', error && 'input-error', className)}
        aria-invalid={error ? 'true' : undefined}
        required={required}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="hint-base">{hint}</p>
      ) : null}
    </div>
  );
}

export function Textarea({ label, hint, error, id, className, required, ...props }) {
  const textareaId = id || props.name;
  return (
    <div>
      {label ? (
        <label className="label-base" htmlFor={textareaId}>
          {label} {required ? <span className="text-rose-500">*</span> : null}
        </label>
      ) : null}
      <textarea
        id={textareaId}
        className={cn('input-field min-h-24 resize-y', error && 'input-error', className)}
        aria-invalid={error ? 'true' : undefined}
        required={required}
        {...props}
      />
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="hint-base">{hint}</p>
      ) : null}
    </div>
  );
}
