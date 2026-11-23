import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Hash,
  Layers3,
  Search,
  Tags as TagsIcon,
  Trash2,
  UserRound,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge, StatusBadge } from '../components/ui/Badge.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { CopyButton } from '../components/ui/CopyButton.jsx';
import { formatDateTime, maskPhone, titleCase } from '../utils/format.js';
import { downloadUrl } from '../utils/download.js';

const PROFILE_FIELDS = [
  ['displayName', 'Display name'],
  ['name', 'First name'],
  ['surname', 'Surname'],
  ['email', 'Email'],
  ['displayNumber', 'Display number'],
  ['tagCount', 'Tag count'],
];

function BatchDetail({ entry, showNumbers }) {
  const rows = entry.result?.rows || [];
  const summary = entry.summary || {};
  return (
    <>
      <div className="grid gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:grid-cols-4 sm:p-6">
        <div className="surface-muted p-3">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Rows</p>
          <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{entry.target?.rowCount ?? rows.length}</p>
        </div>
        <div className="surface-muted p-3">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Succeeded</p>
          <p className="mt-1 text-xl font-semibold text-emerald-700 dark:text-emerald-300">{summary.succeeded ?? '—'}</p>
        </div>
        <div className="surface-muted p-3">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Failed</p>
          <p className="mt-1 text-xl font-semibold text-rose-700 dark:text-rose-300">{summary.failed ?? '—'}</p>
        </div>
        <div className="surface-muted p-3">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Delay</p>
          <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
            {summary.delayMs ? `${summary.delayMs / 1000}s` : '—'}
          </p>
        </div>
      </div>
      {entry.result?.error ? <div className="px-5 pt-5 sm:px-6"><ErrorAlert title="Batch note" message={entry.result.error} /></div> : null}
      <div className="scrollbar-thin max-h-[560px] overflow-auto">
        <table className="w-full min-w-[720px]">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800">
            <tr>
              <th className="table-head">Row</th>
              <th className="table-head">Number</th>
              <th className="table-head">Status</th>
              <th className="table-head">Display name</th>
              <th className="table-head">Tags</th>
              <th className="table-head">Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row.rowId}>
                <td className="table-cell text-slate-400">{row.rowNumber}</td>
                <td className="table-cell whitespace-nowrap font-mono text-xs">
                  {showNumbers ? row.phone || row.phoneMasked : row.phoneMasked || maskPhone(row.phone)}
                </td>
                <td className="table-cell"><StatusBadge status={row.status} /></td>
                <td className="table-cell">{row.displayName || '—'}</td>
                <td className="table-cell">
                  {row.tags?.length ? <span className="text-xs">{row.tags.map((tag) => tag.tag).join(', ')}</span> : '—'}
                </td>
                <td className="table-cell max-w-[280px] text-xs text-rose-600 dark:text-rose-400">{row.error || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function SingleDetail({ entry, showNumbers }) {
  const result = entry.result;
  const tags = result?.tags || [];
  if (!result) {
    return (
      <div className="p-5 sm:p-6">
        <EmptyState
          compact
          icon={XCircle}
          title="No result data stored"
          description="This operation failed before a result was returned. The error summary remains available in the metadata."
        />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:p-6">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-400">Stored target</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-800 dark:text-slate-200">
            {showNumbers ? entry.target?.phone || result.phone : entry.target?.phoneMasked || maskPhone(entry.target?.phone || result.phone)}
          </p>
        </div>
        <CopyButton value={result} label="Copy JSON" />
      </div>

      {result.profilePresent || result.availableFields?.length ? (
        <div className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
          {PROFILE_FIELDS.map(([key, label]) => {
            const value = result.profile?.[key];
            return (
              <div key={key}>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                <p className="mt-1.5 break-words text-sm font-medium text-slate-800 dark:text-slate-200">
                  {value === null || value === undefined || value === '' ? (
                    <span className="text-xs italic text-slate-400">Not provided</span>
                  ) : (
                    String(value)
                  )}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-5 sm:p-6">
          <EmptyState
            compact
            icon={Search}
            title={entry.type === 'tags' ? 'No tags returned' : 'No profile returned'}
            description="The stored result is empty. This is not necessarily an error; the service may not have data for that number."
          />
        </div>
      )}

      {tags.length ? (
        <div className="border-t border-slate-100 p-5 dark:border-slate-800 sm:p-6">
          <div className="flex items-center gap-2">
            <TagsIcon className="h-4 w-4 text-slate-400" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Tags</p>
            <Badge>{tags.length}</Badge>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.map((tag, index) => (
              <span key={`${tag.tag}-${index}`} className="tag-chip">
                {tag.tag}
                {tag.count ? <span className="text-xs text-slate-400">×{tag.count}</span> : null}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}

export function HistoryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showNumbers, setShowNumbers] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  usePageTitle(entry ? `${titleCase(entry.type)} result` : 'Result');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.historyEntry(id);
      setEntry(data.entry);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    setDeleting(true);
    try {
      await api.deleteHistory(id);
      notify({ type: 'success', title: 'Result deleted' });
      navigate('/history', { replace: true });
    } catch (requestError) {
      notify({ type: 'error', title: 'Delete failed', message: requestError.message });
      setDeleting(false);
    }
  };

  if (loading) return <PageSkeleton rows={2} />;

  if (error || !entry) {
    return (
      <div className="space-y-6">
        <Link to="/history" className="btn-ghost btn-sm -ml-2">
          <ArrowLeft className="h-4 w-4" /> Back to history
        </Link>
        <ErrorAlert
          title={error?.status === 404 ? 'Result not found' : 'Result could not be loaded'}
          message={error?.message || 'The local result file may have been deleted.'}
          onRetry={() => load()}
        />
      </div>
    );
  }

  const isBatch = entry.type === 'batch';

  return (
    <div className="space-y-7">
      <div>
        <Link to="/history" className="btn-ghost btn-sm -ml-2 mb-3">
          <ArrowLeft className="h-4 w-4" /> Back to history
        </Link>
        <PageHeader
          eyebrow="Stored result"
          title={`${titleCase(entry.type)} ${isBatch ? 'batch' : 'lookup'}`}
          description={`${formatDateTime(entry.startedAt)}${entry.finishedAt ? ` · finished ${formatDateTime(entry.finishedAt)}` : ''}`}
          actions={
            <>
              <Button variant="secondary" onClick={() => setShowNumbers((value) => !value)}>
                {showNumbers ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showNumbers ? 'Hide numbers' : 'Show numbers'}
              </Button>
              {isBatch ? (
                <Button
                  variant="secondary"
                  onClick={() => downloadUrl(`/api/history/${entry.id}/download?format=csv`, `gtc-result-${entry.id}.csv`)}
                >
                  <Download className="h-4 w-4" /> CSV
                </Button>
              ) : null}
              <Button
                variant="secondary"
                onClick={() => downloadUrl(`/api/history/${entry.id}/download?format=json`, `gtc-result-${entry.id}.json`)}
              >
                <FileJson className="h-4 w-4" /> JSON
              </Button>
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={entry.status} />
        <Badge tone="brand">{titleCase(entry.type)}</Badge>
        {entry.account ? <Badge>{entry.account}</Badge> : null}
        {isBatch ? <Badge><Layers3 className="h-3 w-3" /> {entry.target?.fileLabel || 'Batch'}</Badge> : null}
        {!isBatch && entry.summary?.tagCount != null ? <Badge><Hash className="h-3 w-3" /> {entry.summary.tagCount} tags</Badge> : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Account</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{entry.account || 'Not recorded'}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Started</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{formatDateTime(entry.startedAt)}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Finished</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{formatDateTime(entry.finishedAt)}</p>
        </div>
        <div className="surface p-4">
          <p className="text-[11px] uppercase tracking-wide text-slate-400">Result ID</p>
          <p className="mt-1.5 truncate font-mono text-xs font-medium text-slate-700 dark:text-slate-300">{entry.id}</p>
        </div>
      </div>

      {entry.summary?.error ? (
        <ErrorAlert title="Stored error" message={entry.summary.error} />
      ) : null}

      <Card>
        <CardHeader
          title={isBatch ? 'Batch results' : 'Lookup result'}
          description={isBatch ? 'Numbers are masked by default in the table.' : 'Contains personal data returned by the service.'}
          icon={isBatch ? Layers3 : UserRound}
        />
        {isBatch ? <BatchDetail entry={entry} showNumbers={showNumbers} /> : <SingleDetail entry={entry} showNumbers={showNumbers} />}
      </Card>

      <details className="surface overflow-hidden">
        <summary className="flex cursor-pointer items-center gap-2 px-5 py-4 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white sm:px-6">
          <FileJson className="h-4 w-4" /> View raw stored JSON
        </summary>
        <pre className="scrollbar-thin max-h-[540px] overflow-auto border-t border-slate-100 bg-slate-950 p-4 text-xs leading-relaxed text-slate-200 dark:border-slate-800">
          {JSON.stringify(entry, null, 2)}
        </pre>
      </details>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <p className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
          <CheckCircle2 className="h-4 w-4 text-brand-600" /> Local-only storage
        </p>
        <p className="mt-1.5">
          This record is a local file identified by a random ID. Download it if you need a copy, then delete it when the
          purpose of the lookup is complete.
        </p>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        title="Delete this result?"
        description="The local result file will be permanently removed."
        confirmLabel="Delete result"
        loading={deleting}
      >
        Download a copy first if you need one. Account credentials and other history entries are not affected.
      </ConfirmDialog>
    </div>
  );
}
