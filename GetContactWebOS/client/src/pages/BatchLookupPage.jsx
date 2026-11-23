import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Layers3,
  LoaderCircle,
  RotateCcw,
  ShieldAlert,
  Upload,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { usePolling } from '../hooks/usePolling.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge, StatusBadge } from '../components/ui/Badge.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { ProgressBar } from '../components/ui/ProgressBar.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { formatBytes, formatDateTime, maskPhone, pluralize } from '../utils/format.js';
import { downloadUrl } from '../utils/download.js';
import { cn } from '../utils/cn.js';

const MAX_PREVIEW_ROWS = 20;
const TERMINAL = new Set(['completed', 'failed', 'cancelled']);

function PreviewTable({ rows, showNumbers }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px]">
        <thead className="bg-slate-50 dark:bg-slate-800/50">
          <tr>
            <th className="table-head w-16">Row</th>
            <th className="table-head">Number</th>
            <th className="table-head">Validation</th>
            <th className="table-head">Notes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((row) => (
            <tr key={row.rowId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
              <td className="table-cell tabular-nums text-slate-400">{row.rowNumber}</td>
              <td className="table-cell whitespace-nowrap font-mono text-xs">
                {showNumbers ? row.phone : row.masked || maskPhone(row.raw)}
              </td>
              <td className="table-cell">
                {row.valid ? (
                  <Badge tone={row.duplicateOf ? 'warning' : 'success'}>
                    {row.duplicateOf ? `Duplicate of row ${row.duplicateOf}` : 'Valid'}
                  </Badge>
                ) : (
                  <Badge tone="danger">Invalid</Badge>
                )}
              </td>
              <td className="table-cell max-w-[320px] text-xs text-slate-500 dark:text-slate-400">
                {row.error || (row.phone ? 'Ready for lookup' : 'No number')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function JobResults({ job, showNumbers, filter, onFilter }) {
  const rows = useMemo(() => {
    if (!job) return [];
    if (filter === 'all') return job.rows;
    if (filter === 'ok') return job.rows.filter((row) => row.status === 'ok');
    return job.rows.filter((row) => ['error', 'skipped'].includes(row.status));
  }, [job, filter]);

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter batch results">
          {[
            { id: 'all', label: `All (${job.rows.length})` },
            { id: 'ok', label: `Successful (${job.succeeded})` },
            { id: 'error', label: `Failed (${job.failed})` },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onFilter(option.id)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition',
                filter === option.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400">Full numbers are hidden by default.</p>
      </div>

      <div className="scrollbar-thin max-h-[540px] overflow-auto">
        <table className="w-full min-w-[760px]">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800">
            <tr>
              <th className="table-head w-16">Row</th>
              <th className="table-head">Number</th>
              <th className="table-head">Status</th>
              <th className="table-head">Display name</th>
              <th className="table-head">Tags</th>
              <th className="table-head">Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row.rowId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td className="table-cell tabular-nums text-slate-400">{row.rowNumber}</td>
                <td className="table-cell whitespace-nowrap font-mono text-xs">
                  {showNumbers ? row.phone || row.phoneMasked : row.phoneMasked}
                </td>
                <td className="table-cell"><StatusBadge status={row.status} /></td>
                <td className="table-cell">{row.displayName || <span className="text-xs text-slate-400">—</span>}</td>
                <td className="table-cell">
                  {row.tags?.length ? (
                    <div className="flex max-w-[260px] flex-wrap gap-1">
                      {row.tags.slice(0, 3).map((tag, index) => (
                        <span key={`${tag.tag}-${index}`} className="badge-neutral whitespace-nowrap">
                          {tag.tag}
                        </span>
                      ))}
                      {row.tags.length > 3 ? <span className="badge-neutral">+{row.tags.length - 3}</span> : null}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">{row.tagCount ?? '—'}</span>
                  )}
                </td>
                <td className="table-cell max-w-[320px] text-xs text-rose-600 dark:text-rose-400">{row.error || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-400">No rows match this filter.</div>
        ) : null}
      </div>
    </div>
  );
}

export function BatchLookupPage() {
  usePageTitle('Batch Lookup');
  const { readyAccount, loading: accountsLoading } = useWorkspace();
  const { notify } = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState('upload'); // 'upload' = CSV file, 'paste' = one-time numbers
  const [pasted, setPasted] = useState('');
  const [type, setType] = useState('tags');
  const [delaySec, setDelaySec] = useState(2);
  const [showNumbers, setShowNumbers] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);
  const [job, setJob] = useState(null);
  const [jobError, setJobError] = useState(null);
  const [resultFilter, setResultFilter] = useState('all');

  const active = job && !TERMINAL.has(job.status);

  const pollJob = useCallback(async () => {
    if (!job?.id) return;
    try {
      const next = await api.batchJob(job.id);
      setJob(next);
      setJobError(null);
      if (TERMINAL.has(next.status)) {
        notify({
          type: next.status === 'completed' && next.failed === 0 ? 'success' : 'warning',
          title: next.status === 'cancelled' ? 'Batch cancelled' : next.status === 'failed' ? 'Batch failed' : 'Batch finished',
          message: `${next.succeeded} succeeded, ${next.failed} failed.`,
        });
      }
    } catch (error) {
      setJobError(error.message);
    }
  }, [job?.id, notify]);

  usePolling(pollJob, 1200, Boolean(active));

  const selectFile = async (nextFile) => {
    if (!nextFile) return;
    if (!nextFile.name.toLowerCase().endsWith('.csv')) {
      setPreviewError('Only .csv files are accepted.');
      return;
    }
    if (nextFile.size > 1024 * 1024) {
      setPreviewError('The CSV is larger than the default 1 MB upload limit.');
      return;
    }
    setFile(nextFile);
    setPreview(null);
    setPreviewError(null);
    setStartError(null);
    setConfirmed(false);
    setJob(null);
    setPreviewLoading(true);
    try {
      const data = await api.batchPreview(nextFile);
      setPreview(data);
    } catch (error) {
      setPreviewError(error.message);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  };

  /**
   * One-time mode: wrap the pasted numbers into an in-memory CSV so they go
   * through exactly the same server-side validation and preview as an upload.
   * Nothing is written to disk on the server or the client.
   */
  const previewPasted = async () => {
    const lines = pasted
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setPreviewError('Paste at least one phone number below.');
      return;
    }
    if (lines.length > 100) {
      setPreviewError(`Paste is limited to 100 numbers (${lines.length} pasted). Split it into smaller batches.`);
      return;
    }
    const csv = `phone\r\n${lines.join('\r\n')}\r\n`;
    const pastedFile = new File([csv], 'pasted-numbers.csv', { type: 'text/csv' });
    setMode('paste');
    await selectFile(pastedFile);
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setPreviewError(null);
  };

  const updatePasted = (event) => {
    setPasted(event.target.value);
    // A stale preview from earlier input would be misleading.
    if (preview) {
      setPreview(null);
      setFile(null);
      setConfirmed(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setPreviewError(null);
    setStartError(null);
    setConfirmed(false);
    setJob(null);
    setJobError(null);
    setResultFilter('all');
    setPasted('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const startBatch = async () => {
    if (!file || !preview || !confirmed) return;
    setStarting(true);
    setStartError(null);
    try {
      const created = await api.batchStart({
        file,
        type,
        delayMs: Math.round(Number(delaySec) * 1000),
        confirmed: true,
        account: readyAccount?.name,
      });
      setJob(created);
      setConfirmOpen(false);
      notify({
        type: 'info',
        title: 'Batch started',
        message: `${created.totalRows} rows queued. Requests run one at a time.`,
      });
    } catch (error) {
      setStartError(error);
      setConfirmOpen(false);
    } finally {
      setStarting(false);
    }
  };

  const cancelBatch = async () => {
    if (!job) return;
    try {
      const next = await api.batchCancel(job.id);
      setJob(next);
      setCancelOpen(false);
      notify({ type: 'warning', title: 'Cancellation requested', message: 'The in-flight request is being stopped.' });
    } catch (error) {
      setCancelOpen(false);
      setJobError(error.message);
    }
  };

  const downloadResult = (format) => {
    if (!job) return;
    const url =
      format === 'csv'
        ? `/api/batch/${encodeURIComponent(job.id)}/export.csv`
        : `/api/batch/${encodeURIComponent(job.id)}/results`;
    downloadUrl(url, `gtc-batch-${job.id}.${format}`);
  };

  const invalidRows = preview?.invalidRows || 0;
  const duplicateRows = preview?.duplicateRows || 0;
  const progress = job ? job.processedRows : 0;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="CSV processing"
        title="Batch lookup"
        description="Validate a small CSV, preview every row, and process it with a conservative delay. Requests run sequentially and can be cancelled."
        actions={
          job ? (
            <Button variant="secondary" onClick={reset} disabled={active}>
              <RotateCcw className="h-4 w-4" /> New batch
            </Button>
          ) : null
        }
      />

      {!accountsLoading && !readyAccount ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Add an account first</p>
              <p className="mt-0.5 opacity-80">Batch requests run with the credential stored by the CLI. Adding one on the Accounts page activates it automatically.</p>
            </div>
          </div>
          <Link to="/accounts" className="btn-secondary btn-sm shrink-0">
            Open accounts
          </Link>
        </div>
      ) : null}

      {startError ? <ErrorAlert title="Batch could not start" message={startError.message} code={startError.code} /> : null}
      {jobError ? <ErrorAlert title="Batch status could not be refreshed" message={jobError} /> : null}

      {!job ? (
        <>
          <Card>
            <CardHeader
              title="1. Add numbers"
              description={mode === 'upload'
                ? 'The file is parsed in memory, not written to an uploads folder.'
                : 'Paste one number per line for a one-time batch — nothing is stored beyond the run result.'}
              icon={FileSpreadsheet}
            />
            <div className="p-5 sm:p-6">
              <Tabs
                className="mb-5"
                tabs={[
                  { id: 'upload', label: 'Upload CSV', icon: Upload },
                  { id: 'paste', label: 'Paste numbers', icon: ClipboardPaste },
                ]}
                active={mode}
                onChange={changeMode}
              />

              {mode === 'upload' ? (
                <div
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition',
                    dragging
                      ? 'border-brand-400 bg-brand-50 dark:border-brand-700 dark:bg-brand-950/30'
                      : 'border-slate-300 bg-slate-50/60 hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900/40',
                  )}
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-brand-700 shadow-sm dark:bg-slate-800 dark:text-brand-300">
                    <Upload className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">Drop a CSV here</p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    One number per row. A <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">phone</code>,{' '}
                    <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">phone_number</code>,{' '}
                    <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">phonenumber</code>, or{' '}
                    <code className="rounded bg-slate-200 px-1 dark:bg-slate-800">nomor</code> header is detected; otherwise
                    the first column is used.
                  </p>
                  <Button variant="secondary" className="mt-5" onClick={() => inputRef.current?.click()} loading={previewLoading}>
                    Browse files
                  </Button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(event) => selectFile(event.target.files?.[0])}
                  />
                  <p className="mt-4 text-[11px] text-slate-400">
                    Default limits: 100 rows · 1 MB · server-enforced
                  </p>
                </div>
              ) : (
                <div>
                  <label className="label-base" htmlFor="batch-paste">Numbers (one per line)</label>
                  <textarea
                    id="batch-paste"
                    rows={7}
                    value={pasted}
                    onChange={updatePasted}
                    placeholder={'08123456789\n+628123456780\n+6581234567'}
                    className="input-field font-mono text-sm"
                    spellCheck="false"
                    autoComplete="off"
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <Button variant="secondary" onClick={previewPasted} loading={previewLoading} disabled={pasted.trim().length === 0}>
                      Validate pasted numbers
                    </Button>
                    <span className="text-xs text-slate-400">
                      Indonesian <code>08…</code> numbers are normalized to <code>+62</code>; other countries need the{' '}
                      <code>+</code> international format. Same 100-row limit as uploads.
                    </span>
                  </div>
                </div>
              )}

              {file ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileSpreadsheet className="h-4 w-4 shrink-0 text-brand-600" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">{file.name}</p>
                      <p className="text-xs text-slate-400">{formatBytes(file.size)}</p>
                    </div>
                  </div>
                  <button type="button" className="btn-ghost btn-sm" onClick={reset}>
                    Remove
                  </button>
                </div>
              ) : null}

              {previewError ? <ErrorAlert className="mt-4" title="CSV validation failed" message={previewError} /> : null}
              {previewLoading ? (
                <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-slate-50 py-8 text-sm text-slate-500 dark:bg-slate-900">
                  <LoaderCircle className="h-4 w-4 animate-spin" /> Validating rows on the server…
                </div>
              ) : null}
            </div>
          </Card>

          {preview ? (
            <>
              <Card>
                <CardHeader
                  title="2. Preview and configure"
                  description="All rows and limits are validated again when processing starts."
                  icon={Eye}
                  action={
                    <Button variant="ghost" size="sm" onClick={() => setShowNumbers((value) => !value)}>
                      {showNumbers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showNumbers ? 'Hide numbers' : 'Show numbers'}
                    </Button>
                  }
                />
                <div className="grid gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:grid-cols-4 sm:p-6">
                  <div className="surface-muted p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Total rows</p>
                    <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{preview.totalRows}</p>
                  </div>
                  <div className="surface-muted p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Valid</p>
                    <p className="mt-1 text-xl font-semibold text-emerald-700 dark:text-emerald-300">{preview.validRows}</p>
                  </div>
                  <div className="surface-muted p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Invalid</p>
                    <p className="mt-1 text-xl font-semibold text-rose-700 dark:text-rose-300">{preview.invalidRows}</p>
                  </div>
                  <div className="surface-muted p-3">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Duplicates</p>
                    <p className="mt-1 text-xl font-semibold text-amber-700 dark:text-amber-300">{duplicateRows}</p>
                  </div>
                </div>

                {invalidRows ? (
                  <div className="mx-5 mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 sm:mx-6">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>
                      {pluralize(invalidRows, 'row')} will be marked as failed and skipped. Valid rows will still be
                      processed, and every successful result is preserved.
                    </p>
                  </div>
                ) : null}

                <PreviewTable rows={preview.rows} showNumbers={showNumbers} />
                {preview.truncated ? (
                  <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400 dark:border-slate-800 sm:px-6">
                    Showing the first {MAX_PREVIEW_ROWS} rows. All {preview.totalRows} rows will be processed.
                  </p>
                ) : null}
              </Card>

              <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
                <Card>
                  <CardHeader title="Processing options" icon={Layers3} />
                  <div className="space-y-5 p-5 sm:p-6">
                    <div>
                      <label className="label-base" htmlFor="batch-type">Lookup type</label>
                      <select
                        id="batch-type"
                        className="input-field"
                        value={type}
                        onChange={(event) => setType(event.target.value)}
                      >
                        <option value="tags">Tags (default)</option>
                        <option value="profile">Profile</option>
                      </select>
                    </div>
                    <div>
                      <label className="label-base" htmlFor="batch-delay">Delay between requests</label>
                      <div className="flex items-center gap-3">
                        <input
                          id="batch-delay"
                          type="number"
                          min="1.5"
                          max="30"
                          step="0.5"
                          value={delaySec}
                          onChange={(event) => setDelaySec(event.target.value)}
                          className="input-field w-28"
                        />
                        <span className="text-sm text-slate-500 dark:text-slate-400">seconds</span>
                      </div>
                      <p className="hint-base">
                        Minimum 1.5 seconds; enforced again on the server. The CLI sleeps between requests to reduce the
                        chance of a temporary block.
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      Requests run one at a time. No automatic retries are performed. If the account is blocked, the batch
                      stops with the results collected so far.
                    </div>
                  </div>
                </Card>

                <Card>
                  <CardHeader title="3. Confirm and start" icon={CheckCircle2} />
                  <div className="space-y-4 p-5 sm:p-6">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
                      <input
                        type="checkbox"
                        checked={confirmed}
                        onChange={(event) => setConfirmed(event.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="text-slate-600 dark:text-slate-300">
                        I confirm I am authorized to look up these numbers and will handle the results lawfully and
                        responsibly.
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        onClick={() => setConfirmOpen(true)}
                        disabled={!confirmed || !readyAccount || preview.validRows === 0 || starting}
                        loading={starting}
                      >
                        Review and start
                      </Button>
                      <span className="text-xs text-slate-400">
                        {preview.validRows === 0 ? 'No valid rows to process.' : `${preview.validRows} valid rows will be requested.`}
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </>
          ) : null}
        </>
      ) : (
        <>
          <Card>
            <CardHeader
              title="Batch progress"
              description={`${job.fileLabel} · ${job.type === 'tags' ? 'Tags' : 'Profile'} lookup · ${job.delayMs / 1000}s delay`}
              icon={LoaderCircle}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={job.status} />
                  {active ? (
                    <Button variant="secondary" size="sm" onClick={() => setCancelOpen(true)}>
                      Cancel
                    </Button>
                  ) : null}
                </div>
              }
            />
            <div className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-medium text-slate-700 dark:text-slate-200">
                  {job.processedRows} of {job.totalRows} rows processed
                </p>
                <p className="text-xs text-slate-400">
                  {job.succeeded} succeeded · {job.failed} failed
                </p>
              </div>
              <ProgressBar value={progress} max={job.totalRows || 1} label="Batch progress" />
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="surface-muted p-3">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Succeeded</p>
                  <p className="mt-1 text-xl font-semibold text-emerald-700 dark:text-emerald-300">{job.succeeded}</p>
                </div>
                <div className="surface-muted p-3">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Failed / invalid</p>
                  <p className="mt-1 text-xl font-semibold text-rose-700 dark:text-rose-300">{job.failed}</p>
                </div>
                <div className="surface-muted p-3">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Started</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">{formatDateTime(job.startedAt)}</p>
                </div>
                <div className="surface-muted p-3">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Status</p>
                  <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">{job.status}</p>
                </div>
              </div>
              {job.error ? <ErrorAlert title="Batch stopped early" message={job.error} /> : null}
              {job.cancelRequested && active ? (
                <p className="text-xs text-amber-600 dark:text-amber-400">Cancellation requested — waiting for the current request to finish stopping.</p>
              ) : null}
              {job.status === 'cancelled' ? (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  The batch was cancelled. Results collected before cancellation are available below.
                </p>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Per-row results"
              description="Successful rows remain available even when other rows fail."
              icon={FileSpreadsheet}
              action={
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setShowNumbers((value) => !value)}>
                    {showNumbers ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showNumbers ? 'Hide numbers' : 'Show numbers'}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => downloadResult('csv')} disabled={job.processedRows === 0}>
                    <Download className="h-3.5 w-3.5" /> CSV
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => downloadResult('json')} disabled={job.processedRows === 0}>
                    <Download className="h-3.5 w-3.5" /> JSON
                  </Button>
                </div>
              }
            />
            <JobResults job={job} showNumbers={showNumbers} filter={resultFilter} onFilter={setResultFilter} />
            {job.historyId ? (
              <div className="border-t border-slate-100 px-5 py-3.5 text-xs text-slate-400 dark:border-slate-800 sm:px-6">
                Saved to local history ·{' '}
                <Link to={`/history/${job.historyId}`} className="font-medium text-brand-700 hover:underline dark:text-brand-400">
                  <History className="mr-1 inline h-3.5 w-3.5" /> View stored batch
                </Link>
              </div>
            ) : null}
          </Card>

          {TERMINAL.has(job.status) ? (
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
              {job.failed > 0 ? (
                <XCircle className="h-5 w-5 shrink-0 text-amber-500" />
              ) : (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
              )}
              <p className="text-slate-600 dark:text-slate-300">
                {job.failed > 0
                  ? 'Completed with some failed rows. Review the error column, export the results, or start a new batch.'
                  : 'All rows completed successfully. Export the results or start a new batch.'}
              </p>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={startBatch}
        title="Start this batch?"
        description="Review the scope before requests are sent."
        confirmLabel={starting ? 'Starting…' : 'Start batch'}
        danger={false}
        loading={starting}
      >
        <div className="space-y-2">
          <p>
            <strong>{preview?.validRows || 0}</strong> valid rows will be requested one at a time, with a{' '}
            <strong>{Number(delaySec).toFixed(1)} second</strong> delay. {preview?.invalidRows || 0} invalid rows will be
            marked as failed.
          </p>
          <p className="text-xs opacity-80">You can cancel after the current in-flight request. Existing results are kept.</p>
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancelBatch}
        title="Cancel this batch?"
        description="The current request will be stopped and no further rows will be sent."
        confirmLabel="Request cancellation"
        cancelLabel="Keep running"
      >
        Results already collected will remain available and can still be exported. No new request will be started.
      </ConfirmDialog>
    </div>
  );
}
