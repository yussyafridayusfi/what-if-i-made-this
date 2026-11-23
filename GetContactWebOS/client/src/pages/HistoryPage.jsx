import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Eye,
  History as HistoryIcon,
  Layers3,
  RefreshCw,
  Search,
  Tags,
  Trash2,
  UserRound,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge, StatusBadge } from '../components/ui/Badge.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { formatDateTime, pluralize, titleCase } from '../utils/format.js';
import { downloadUrl } from '../utils/download.js';

const PAGE_SIZE = 10;

function typeIcon(type) {
  if (type === 'batch') return Layers3;
  if (type === 'tags') return Tags;
  return UserRound;
}

export function HistoryPage() {
  usePageTitle('Results History');
  const { notify } = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await api.history();
      setEntries(data.entries || []);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    let list = [...entries];
    if (typeFilter !== 'all') list = list.filter((entry) => entry.type === typeFilter);
    if (statusFilter !== 'all') list = list.filter((entry) => entry.status === statusFilter);
    if (query.trim()) {
      const search = query.trim().toLowerCase();
      list = list.filter((entry) =>
        [
          entry.id,
          entry.type,
          entry.status,
          entry.account,
          entry.target?.phoneMasked,
          entry.target?.fileLabel,
          entry.summary?.displayName,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(search)),
      );
    }
    list.sort((a, b) =>
      sort === 'oldest'
        ? String(a.startedAt).localeCompare(String(b.startedAt))
        : String(b.startedAt).localeCompare(String(a.startedAt)),
    );
    return list;
  }, [entries, typeFilter, statusFilter, query, sort]);

  const pageCount = Math.max(Math.ceil(filtered.length / PAGE_SIZE), 1);
  const safePage = Math.min(page, pageCount);
  const current = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const remove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteHistory(deleteTarget.id);
      setEntries((currentEntries) => currentEntries.filter((entry) => entry.id !== deleteTarget.id));
      notify({ type: 'success', title: 'Result deleted', message: 'The local result file was removed.' });
      setDeleteTarget(null);
    } catch (requestError) {
      notify({ type: 'error', title: 'Delete failed', message: requestError.message });
    } finally {
      setDeleting(false);
    }
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      const data = await api.clearHistory();
      setEntries([]);
      setClearOpen(false);
      notify({ type: 'success', title: 'History cleared', message: `${data.deleted} local result file(s) deleted.` });
    } catch (requestError) {
      notify({ type: 'error', title: 'Could not clear history', message: requestError.message });
    } finally {
      setClearing(false);
    }
  };

  if (loading) return <PageSkeleton rows={2} />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Local storage"
        title="Results history"
        description="Operations are stored as local files with random identifiers. Phone numbers are masked in this list and never used in file names."
        actions={
          <>
            <Button variant="secondary" onClick={() => load({ silent: true })} loading={refreshing}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button variant="danger" onClick={() => setClearOpen(true)} disabled={entries.length === 0}>
              <Trash2 className="h-4 w-4" /> Clear all
            </Button>
          </>
        }
      />

      {error ? <ErrorAlert message={error.message} onRetry={() => load()} /> : null}

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search masked target, alias, ID…"
              className="input-field py-2 pl-9 text-sm"
              aria-label="Search history"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input-field w-auto py-2 text-xs"
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by operation type"
            >
              <option value="all">All types</option>
              <option value="profile">Profile</option>
              <option value="tags">Tags</option>
              <option value="batch">Batch</option>
            </select>
            <select
              className="input-field w-auto py-2 text-xs"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="success">Success</option>
              <option value="partial">Partial</option>
              <option value="error">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              className="input-field w-auto py-2 text-xs"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort history"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              icon={HistoryIcon}
              title="No local results yet"
              description="Profile, tag, and batch operations are saved here. You can download or delete each result at any time."
              action={<Link to="/lookup" className="btn-primary">Run a lookup</Link>}
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              compact
              icon={Search}
              title="No results match your filters"
              description="Clear the search and filters to see the stored results."
              action={
                <button type="button" className="btn-secondary btn-sm" onClick={() => { setQuery(''); setTypeFilter('all'); setStatusFilter('all'); }}>
                  Clear filters
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px]">
                <thead className="bg-slate-50 dark:bg-slate-800/50">
                  <tr>
                    <th className="table-head">Operation</th>
                    <th className="table-head">Target</th>
                    <th className="table-head">Account</th>
                    <th className="table-head">Status</th>
                    <th className="table-head">Started</th>
                    <th className="table-head text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {current.map((entry) => {
                    const Icon = typeIcon(entry.type);
                    return (
                      <tr key={entry.id} className="group hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="table-cell">
                          <div className="flex items-center gap-2.5">
                            <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{titleCase(entry.type)}</p>
                              <p className="font-mono text-[10px] text-slate-400">{entry.id.slice(0, 8)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-cell">
                          {entry.type === 'batch' ? (
                            <div>
                              <p className="max-w-[230px] truncate text-sm text-slate-700 dark:text-slate-200">{entry.target?.fileLabel || 'Batch'}</p>
                              <p className="text-xs text-slate-400">{pluralize(entry.target?.rowCount || 0, 'row')}</p>
                            </div>
                          ) : (
                            <div>
                              <p className="font-mono text-xs text-slate-700 dark:text-slate-200">{entry.target?.phoneMasked || 'Not stored'}</p>
                              <p className="text-xs text-slate-400">{entry.summary?.displayName || (entry.summary?.tagCount != null ? `${entry.summary.tagCount} tags` : '—')}</p>
                            </div>
                          )}
                        </td>
                        <td className="table-cell text-xs">{entry.account || '—'}</td>
                        <td className="table-cell"><StatusBadge status={entry.status} /></td>
                        <td className="table-cell whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">{formatDateTime(entry.startedAt)}</td>
                        <td className="table-cell">
                          <div className="flex items-center justify-end gap-1">
                            <Link to={`/history/${entry.id}`} className="btn-ghost btn-sm" aria-label="View result">
                              <Eye className="h-3.5 w-3.5" /> View
                            </Link>
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() => downloadUrl(`/api/history/${entry.id}/download?format=json`, `gtc-result-${entry.id}.json`)}
                              aria-label="Download JSON"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              onClick={() => setDeleteTarget(entry)}
                              aria-label="Delete result"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setPage((value) => Math.max(value - 1, 1))} disabled={safePage <= 1}>
                  Previous
                </Button>
                <Badge>Page {safePage} of {pageCount}</Badge>
                <Button variant="secondary" size="sm" onClick={() => setPage((value) => Math.min(value + 1, pageCount))} disabled={safePage >= pageCount}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <p className="font-semibold text-slate-800 dark:text-slate-200">Retention</p>
        <p className="mt-1">
          Results remain until you delete them or the server&apos;s configured retention period removes them. Files are stored
          locally, are never committed to Git by this project, and use random identifiers instead of phone numbers.
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={remove}
        title="Delete this local result?"
        description="The result file will be removed from the local filesystem. This cannot be undone."
        confirmLabel="Delete result"
        loading={deleting}
      >
        {deleteTarget ? (
          <span>
            {titleCase(deleteTarget.type)} from {formatDateTime(deleteTarget.startedAt)}. Download it first if you need a copy.
          </span>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={clearAll}
        title="Delete all local results?"
        description={`This will delete ${entries.length} stored result file(s), including partial batches.`}
        confirmLabel="Delete everything"
        loading={clearing}
      >
        Credentials and account configuration are not affected. This action cannot be undone.
      </ConfirmDialog>
    </div>
  );
}
