import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  Gauge,
  History,
  Layers3,
  RefreshCw,
  Search,
  ShieldCheck,
  Tags,
  UserRound,
  Users,
  Waves,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { StatCard } from '../components/ui/StatCard.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge, StatusBadge } from '../components/ui/Badge.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { formatDateTime, pluralize, titleCase } from '../utils/format.js';
import { cn } from '../utils/cn.js';

const features = [
  {
    to: '/lookup',
    title: 'Phone Lookup',
    description: 'Retrieve the profile fields available for a number.',
    icon: Search,
    tone: 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
  },
  {
    to: '/tags',
    title: 'Number Tags',
    description: 'See the tags other people have saved for a number.',
    icon: Tags,
    tone: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
  {
    to: '/batch',
    title: 'Batch Lookup',
    description: 'Validate a small CSV, confirm, and process with delays.',
    icon: Layers3,
    tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  {
    to: '/quota',
    title: 'Account Quota',
    description: 'Review remaining search and number-detail allowance.',
    icon: Gauge,
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  {
    to: '/accounts',
    title: 'Accounts',
    description: 'Add, switch, or remove credentials stored by the CLI.',
    icon: Users,
    tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  },
  {
    to: '/verification',
    title: 'CAPTCHA & Verification',
    description: 'Handle a temporary block or guided WhatsApp registration.',
    icon: ShieldCheck,
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  },
  {
    to: '/history',
    title: 'Results History',
    description: 'Review, download, or delete results stored on this machine.',
    icon: History,
    tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
];

export function DashboardPage() {
  usePageTitle('Dashboard');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setData(await api.dashboard());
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

  if (loading) return <PageSkeleton />;

  const active = data?.accounts?.activeDetails;
  const search = data?.quota?.search;
  const detail = data?.quota?.numberDetail;
  const recent = data?.recent || [];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Overview"
        title="Your local lookup workspace"
        description="A single place to run supported CLI operations, understand your account status, and manage local results."
        actions={
          <Button variant="secondary" onClick={() => load({ silent: true })} loading={refreshing}>
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {error ? <ErrorAlert message={error.message} code={error.code} onRetry={() => load()} /> : null}

      {data?.integration?.ready === false ? (
        <ErrorAlert
          title="Python integration is not ready"
          message={data.integration.error || 'Install the Python dependencies and confirm PYTHON_BIN in .env.'}
          action={
            <code className="inline-block rounded-lg bg-white/60 px-2.5 py-1.5 font-mono text-xs text-rose-900 dark:bg-black/20 dark:text-rose-100">
              npm run setup:python
            </code>
          }
        />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active account"
          value={active?.name || 'No account'}
          hint={active?.phoneMasked || 'Add or activate an account to start'}
          icon={UserRound}
          tone="brand"
        />
        <StatCard
          label="Search allowance"
          value={search?.remaining ?? '—'}
          hint={search?.limit ? `${search.remaining ?? '?'} of ${search.limit} remaining` : 'Quota not available'}
          icon={Search}
          tone="blue"
        />
        <StatCard
          label="Number detail allowance"
          value={detail?.remaining ?? '—'}
          hint={detail?.limit ? `${detail.remaining ?? '?'} of ${detail.limit} remaining` : 'Quota not available'}
          icon={Gauge}
          tone="amber"
        />
        <StatCard
          label="Recent operations"
          value={recent.length}
          hint={recent.length ? `Last ${formatDateTime(recent[0].startedAt)}` : 'No local operations yet'}
          icon={History}
          tone="slate"
        />
      </div>

      {!data?.accounts?.active && data?.integration?.ready !== false ? (
        <div className="overflow-hidden rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 to-white p-5 dark:border-brand-900 dark:from-brand-950/70 dark:to-slate-900 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <Badge tone="brand">Setup needed</Badge>
              <h2 className="mt-2 text-lg font-semibold text-slate-950 dark:text-white">Connect your own account</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Add credentials you already own, or use the guided WhatsApp registration flow. The app never returns
                tokens or final keys to the browser.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/accounts" className="btn-secondary">
                Add account
              </Link>
              <Link to="/verification" className="btn-primary">
                Guided registration
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {data?.accounts?.error ? (
        <ErrorAlert title="Account store unavailable" message={data.accounts.error} />
      ) : null}
      {data?.quotaError ? (
        <ErrorAlert
          title="Quota could not be refreshed"
          message={data.quotaError}
          action={
            <div className="flex gap-2">
              <Link to="/quota" className="btn-secondary btn-sm">
                Open quota
              </Link>
              <Link to="/verification" className="btn-secondary btn-sm">
                Check account status
              </Link>
            </div>
          }
        />
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <Card>
          <CardHeader
            title="Recent operations"
            description="Local history only. Phone numbers are masked in the summary."
            action={
              <Link to="/history" className="btn-ghost btn-sm">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {recent.length ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.slice(0, 5).map((entry) => (
                <Link
                  key={entry.id}
                  to={`/history/${entry.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:px-6"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {entry.type === 'batch' ? <Layers3 className="h-4 w-4" /> : entry.type === 'tags' ? <Tags className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {entry.type === 'batch' ? entry.target?.fileLabel || 'Batch lookup' : titleCase(entry.type)}
                      </p>
                      <StatusBadge status={entry.status} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {entry.target?.phoneMasked || entry.target?.rowCount ? `${entry.target?.phoneMasked || pluralize(entry.target?.rowCount || 0, 'row')}` : 'No target stored'}
                      {' · '}
                      {formatDateTime(entry.startedAt)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-5 sm:p-6">
              <EmptyState
                compact
                icon={Waves}
                title="No operations yet"
                description="Run a phone lookup or a small batch to see results and status here."
                action={
                  <Link to="/lookup" className="btn-primary">
                    Start a lookup
                  </Link>
                }
              />
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Account status" description="Current selected credential." icon={UserRound} />
            <div className="space-y-4 p-5 sm:p-6">
              {active ? (
                <>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Alias</p>
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">{active.name}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="surface-muted p-3">
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">Phone</p>
                      <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">
                        {active.phoneMasked || 'Not stored'}
                      </p>
                    </div>
                    <div className="surface-muted p-3">
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">Status</p>
                      <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Selected
                      </p>
                    </div>
                  </div>
                  {data.quota?.renewDate ? (
                    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        Quota renews <strong className="font-medium">{data.quota.renewDate}</strong>
                      </span>
                    </div>
                  ) : null}
                  <Link to="/accounts" className="btn-secondary btn-sm w-full">
                    Manage accounts
                  </Link>
                </>
              ) : (
                <EmptyState
                  compact
                  icon={Users}
                  title="No active account"
                  description="Add existing credentials or register a number you control."
                  action={
                    <Link to="/accounts" className="btn-primary btn-sm">
                      Open accounts
                    </Link>
                  }
                />
              )}
            </div>
          </Card>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Use it responsibly</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Only look up numbers you are authorized to inspect. There is no automatic retry, CAPTCHA bypass, or
                  mass-harvesting feature in this interface.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Available features</h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Everything the source CLI supports, mapped to a dedicated screen.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.to}
                to={feature.to}
                className="group surface flex items-start gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift dark:hover:border-brand-900"
              >
                <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', feature.tone)}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {feature.title}
                    <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{feature.description}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {loading ? null : (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Local server connected
          </span>
          <span>·</span>
          <span>Python {data?.integration?.pythonVersion || 'not detected'}</span>
          <span>·</span>
          <span>{data?.integration?.accountCount ?? 0} stored credential(s)</span>
        </div>
      )}
    </div>
  );
}
