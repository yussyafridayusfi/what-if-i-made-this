import { Link } from 'react-router-dom';
import { LogOut, Menu, Moon, Sun, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { maskPhone } from '../utils/format.js';

export function Topbar({ onOpenMenu }) {
  const { theme, toggle } = useTheme();
  const { logout } = useAuth();
  const { readyAccount, loading } = useWorkspace();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/70 bg-[#f3f6f5]/85 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/80 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="hidden items-center gap-2 text-xs font-medium text-slate-400 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Local session
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/accounts"
          className="hidden max-w-[260px] items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left shadow-sm transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 sm:flex"
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
            <UserRound className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
              {loading ? 'Loading account…' : readyAccount?.name || 'No active account'}
            </span>
            <span className="block truncate text-[10px] text-slate-400">
              {readyAccount?.phoneMasked || 'Select an account'}
            </span>
          </span>
        </Link>

        <button
          type="button"
          onClick={toggle}
          className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white"
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={logout}
          className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-rose-400"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}

export function AccountBarMobile() {
  const { readyAccount } = useWorkspace();
  return (
    <Link
      to="/accounts"
      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:hidden"
    >
      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
        <UserRound className="h-4 w-4 text-brand-600" />
        {readyAccount?.name || 'No active account'}
      </span>
      <span className="text-xs text-slate-400">{readyAccount?.phoneMasked || maskPhone(null)}</span>
    </Link>
  );
}
