import { Link } from 'react-router-dom';
import { Compass, Home, RotateCcw } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle.js';

export function NotFoundPage() {
  usePageTitle('Page not found');

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
        <Compass className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700 dark:text-brand-400">
        404 · Unknown screen
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
        This page is not part of the workspace
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        The address you followed does not match any screen in GetContact WebOS. Use the navigation on the left to return
        to a known page.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-primary">
          <Home className="h-4 w-4" /> Go to dashboard
        </Link>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => window.history.back()}
        >
          <RotateCcw className="h-4 w-4" /> Go back
        </button>
      </div>
    </div>
  );
}
