import { NavLink } from 'react-router-dom';
import {
  Gauge,
  History,
  LayoutDashboard,
  Layers3,
  Search,
  Settings,
  ShieldCheck,
  Tags,
  Users,
  X,
} from 'lucide-react';
import { cn } from '../utils/cn.js';

export const navigation = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/lookup', label: 'Phone Lookup', icon: Search },
  { to: '/tags', label: 'Number Tags', icon: Tags },
  { to: '/batch', label: 'Batch Lookup', icon: Layers3 },
  { to: '/quota', label: 'Account Quota', icon: Gauge },
  { to: '/accounts', label: 'Accounts', icon: Users },
  { to: '/verification', label: 'CAPTCHA & Verification', icon: ShieldCheck },
  { to: '/history', label: 'Results History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-teal-800 text-white shadow-sm">
        <span className="absolute -right-2 -top-3 h-7 w-7 rounded-full bg-white/15" />
        <span className="absolute -bottom-3 -left-1 h-6 w-6 rounded-full bg-white/10" />
        <Search className="relative h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
      </span>
      {!compact ? (
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white">
            GetContact <span className="text-brand-700 dark:text-brand-400">WebOS</span>
          </span>
          <span className="block text-[11px] font-medium text-slate-400">Local research workspace</span>
        </span>
      ) : null}
    </div>
  );
}

export function SidebarNav({ onNavigate }) {
  return (
    <nav className="space-y-1" aria-label="Main navigation">
      {navigation.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) => cn('nav-link', isActive && 'nav-link-active')}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

export function DesktopSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] flex-col border-r border-slate-200/80 bg-white/90 px-4 py-5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 lg:flex">
      <div className="px-2">
        <Brand />
      </div>
      <div className="mt-8 flex-1">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Workspace</p>
        <SidebarNav />
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Independent project</p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Not affiliated with GetContact. Use only accounts and phone numbers you are authorized to access.
        </p>
      </div>
    </aside>
  );
}

export function MobileDrawer({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-label="Close navigation"
      />
      <aside className="relative flex h-full w-[86%] max-w-[320px] flex-col border-r border-slate-200 bg-white px-4 py-5 shadow-lift animate-slide-up dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between px-1">
          <Brand />
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-7 flex-1 overflow-y-auto">
          <SidebarNav onNavigate={onClose} />
        </div>
        <p className="px-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Local-only interface. Not affiliated with GetContact.
        </p>
      </aside>
    </div>
  );
}
