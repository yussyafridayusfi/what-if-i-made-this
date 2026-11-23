import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Loader2, MessageSquare, Search, Trash2 } from 'lucide-react';
import type { HistoryItem } from '@insightly/shared';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { CATEGORY_LABELS, formatRelative, STATUS_LABELS } from '../lib/format';

export default function HistoryPage() {
  const { historyVersion, refreshHistory } = useApp();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      api
        .history(query.trim() || undefined)
        .then((list) => {
          setItems(list);
          setError(null);
        })
        .catch((e) => setError((e as Error).message));
    }, 200);
    return () => clearTimeout(t);
  }, [query, historyVersion]);

  const remove = async (item: HistoryItem) => {
    if (!window.confirm(`Delete "${item.conversation.title}" and its analyses?`)) return;
    try {
      await api.deleteConversation(item.conversation.id);
      refreshHistory();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">History</h1>
      <p className="muted mt-1 text-sm">Your previous conversations and research analyses.</p>

      <div className="relative mt-5">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
        <input className="input pl-9" placeholder="Search conversations…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search history" />
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <ul className="mt-5 space-y-2">
        {items === null && !error && (
          <li className="flex justify-center py-10 text-[var(--text-muted)]">
            <Loader2 className="animate-spin" />
          </li>
        )}
        {items?.length === 0 && (
          <li className="card text-center text-sm">
            <p className="muted">{query ? 'No conversations match your search.' : 'No conversations yet.'}</p>
            {!query && (
              <Link to="/" className="btn-primary mt-4">
                Start your first research
              </Link>
            )}
          </li>
        )}
        {items?.map((item) => {
          const a = item.latestAnalysis;
          return (
            <li key={item.conversation.id} className="card flex items-start gap-3 p-4">
              <MessageSquare size={18} className="mt-0.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <Link to={`/chat/${item.conversation.id}`} className="block truncate font-medium hover:underline">
                  {item.conversation.title}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  {a && <span className="chip muted">{CATEGORY_LABELS[a.category]}</span>}
                  {a && <span>{STATUS_LABELS[a.status]}</span>}
                  <span>{item.messageCount} messages</span>
                  <span>{formatRelative(item.conversation.updatedAt)}</span>
                  {a?.dataMode === 'sample' && <span className="text-amber-700 dark:text-amber-300">sample data</span>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {a?.status === 'completed' && (
                  <Link to={`/analysis/${a.id}`} className="btn-ghost px-2" title="Open latest analysis" aria-label="Open latest analysis">
                    <BarChart3 size={16} />
                  </Link>
                )}
                <button className="btn-ghost px-2 hover:text-red-600" onClick={() => remove(item)} title="Delete conversation" aria-label="Delete conversation">
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
