import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Database,
  FileSpreadsheet,
  Gauge,
  HardDrive,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Toggle } from '../components/ui/Toggle.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { formatBytes, pluralize } from '../utils/format.js';

function SettingRow({ icon: Icon, label, value, hint }) {
  return (
    <div className="flex items-start gap-3 py-3.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{label}</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{value}</p>
        </div>
        {hint ? <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{hint}</p> : null}
      </div>
    </div>
  );
}

export function SettingsPage() {
  usePageTitle('Settings');
  const { theme, toggle } = useTheme();
  const { logout } = useAuth();
  const { notify } = useToast();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings(await api.settings());
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const clearHistory = async () => {
    setClearing(true);
    try {
      const data = await api.clearHistory();
      setClearOpen(false);
      notify({ type: 'success', title: 'Local results deleted', message: `${data.deleted} file(s) removed.` });
    } catch (requestError) {
      notify({ type: 'error', title: 'Could not clear results', message: requestError.message });
    } finally {
      setClearing(false);
    }
  };

  if (loading) return <PageSkeleton rows={2} />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Appearance, local retention, and safety limits. Server configuration is read from .env and cannot be changed from the browser."
      />

      {error ? <ErrorAlert message={error.message} onRetry={load} /> : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Appearance" description="Light theme is the default on first visit." icon={theme === 'dark' ? Moon : Sun} />
            <div className="p-5 sm:p-6">
              <Toggle
                checked={theme === 'dark'}
                onChange={toggle}
                label="Dark mode"
                description="Stored as a display preference in this browser only. No account data is stored there."
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Safety and privacy limits" description="Configured on the server and enforced again for every request." icon={ShieldCheck} />
            <div className="divide-y divide-slate-100 px-5 dark:divide-slate-800 sm:px-6">
              <SettingRow
                icon={FileSpreadsheet}
                label="Batch row limit"
                value={`${settings?.batch?.maxRows ?? '—'} rows`}
                hint="Invalid rows are reported but do not block other rows."
              />
              <SettingRow
                icon={HardDrive}
                label="Maximum CSV size"
                value={settings ? formatBytes(settings.batch.maxFileBytes) : '—'}
                hint="Uploads are held in memory and not written to an upload directory."
              />
              <SettingRow
                icon={Timer}
                label="Minimum request delay"
                value={settings ? `${settings.batch.minDelayMs / 1000}s` : '—'}
                hint="Batch lookups are sequential and cannot go below this delay."
              />
              <SettingRow
                icon={Gauge}
                label="CAPTCHA attempts"
                value={settings ? pluralize(settings.captchaMaxAttempts, 'attempt') : '—'}
                hint="No automatic retry or CAPTCHA-solving mechanism is provided."
              />
              <SettingRow
                icon={Ban}
                label="Automatic retries"
                value="Disabled"
                hint="A failed request is reported to you. The app does not retry indefinitely."
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Data retention" description="Local result files are kept on this machine." icon={Database} />
            <div className="divide-y divide-slate-100 px-5 dark:divide-slate-800 sm:px-6">
              <SettingRow
                icon={Timer}
                label="Automatic cleanup"
                value={
                  settings?.retentionDays
                    ? `After ${pluralize(settings.retentionDays, 'day')}`
                    : 'Disabled'
                }
                hint="Configured with RESULT_RETENTION_DAYS. Set it to 0 to disable automatic cleanup."
              />
              <SettingRow
                icon={Database}
                label="Maximum stored entries"
                value={`${settings?.maxHistoryEntries ?? '—'} results`}
                hint="Configured with MAX_HISTORY_ENTRIES. The oldest entries are removed first."
              />
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Deleting local results does not affect credentials or the upstream service.
              </p>
              <div className="flex gap-2">
                <Link to="/history" className="btn-secondary btn-sm">Open history</Link>
                <Button variant="danger" size="sm" onClick={() => setClearOpen(true)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete all results
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Session</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Signed HTTP-only local session</p>
              </div>
              <Badge tone="success">Active</Badge>
            </div>
            <Button variant="secondary" className="mt-4 w-full" onClick={logout}>
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">About this build</p>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Version</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{settings?.version}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Environment</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{settings?.environment}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Storage</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{settings?.storage}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Auto-retry</dt>
                <dd className="font-medium text-slate-700 dark:text-slate-200">{settings?.autoRetry ? 'Enabled' : 'Disabled'}</dd>
              </div>
            </dl>
          </Card>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            <p className="font-semibold">Independent and unaffiliated</p>
            <p className="mt-1.5">{settings?.disclaimer}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-200">Server configuration</p>
            <p className="mt-1.5">
              To change retention, batch limits, the access token, or Python path, edit the root <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">.env</code> file and restart the server.
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={clearHistory}
        title="Delete all local results?"
        description="Every stored lookup and batch result will be permanently removed."
        confirmLabel="Delete all results"
        loading={clearing}
      >
        Credentials, account configuration, and settings are not affected. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}
