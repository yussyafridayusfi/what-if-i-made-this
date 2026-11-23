import { useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { History, MessageSquarePlus, Settings } from 'lucide-react';
import type { HistoryItem } from '@insightly/shared';
import { api } from '../../api/client';
import { useApp } from '../../context/AppContext';
import Logo from '../Logo';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition ${
    isActive ? 'bg-brand-50 font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'muted hover:bg-black/5 dark:hover:bg-white/10'
  }`;

export default function Sidebar() {
  const { historyVersion } = useApp();
  const [recent, setRecent] = useState<HistoryItem[]>([]);
  const { conversationId } = useParams();

  useEffect(() => {
    api
      .history()
      .then((items) => setRecent(items.slice(0, 12)))
      .catch(() => setRecent([]));
  }, [historyVersion]);

  return (
    <nav className="flex h-full flex-col gap-1 p-3" aria-label="Main">
      <Link to="/" className="mb-3 px-2 py-1">
        <Logo />
      </Link>
      <NavLink to="/" end className={navClass}>
        <MessageSquarePlus size={16} /> New research
      </NavLink>
      <NavLink to="/history" className={navClass}>
        <History size={16} /> History
      </NavLink>
      <NavLink to="/settings" className={navClass}>
        <Settings size={16} /> Settings
      </NavLink>

      <div className="mt-5 px-3 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">Recent</div>
      <div className="mt-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
        {recent.length === 0 && <p className="px-3 py-2 text-xs text-[var(--text-muted)]">No conversations yet.</p>}
        {recent.map((item) => (
          <Link
            key={item.conversation.id}
            to={`/chat/${item.conversation.id}`}
            title={item.conversation.title}
            className={`truncate rounded-lg px-3 py-1.5 text-sm transition ${
              conversationId === item.conversation.id ? 'bg-black/5 dark:bg-white/10' : 'muted hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            {item.conversation.title}
          </Link>
        ))}
      </div>
      <p className="px-3 pt-2 text-[11px] leading-snug text-[var(--text-muted)]">
        Public sources only · sample data is always labeled.
      </p>
    </nav>
  );
}
