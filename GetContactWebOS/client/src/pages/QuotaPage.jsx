import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Gauge, RefreshCw, Search, ShieldAlert, TriangleAlert } from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { formatDateTime, pluralize } from '../utils/format.js';
import { cn } from '../utils/cn.js';

function QuotaRing({ remaining, limit, tone }) {
  const hasLimit = typeof limit === 'number' && limit > 0;
  const percentage = hasLimit ? Math.max(0, Math.min(100, (remaining / limit) * 100)) : 0;
  const tones = {
    brand: { track: 'text-brand-100 dark:text-brand-950', bar: 'text-brand-600 dark:text-brand-400' },
    blue: { track: 'text-blue-100 dark:text-blue-950', bar: 'text-blue-600 dark:text-blue-400' },
  };
  const selected = tones[tone] || tones.brand;
  return (
    <div className="relative grid h-32 w-32 shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" className={cn('stroke-current', selected.track)} />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          className={cn('stroke-current transition-all duration-500', selected.bar)}
          strokeDasharray={`${(percentage / 100) * 326.7} 326.7`}
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
          {remaining === null || remaining === undefined ? '—' : remaining}
        </p>
        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
          {hasLimit ? `of ${limit}` : 'remaining'}
        </p>
      </div>
    </div>
  );
}

function QuotaCard({ title, description, data, icon: Icon, tone }) {
  const remaining = data?.remaining;
  const limit = data?.limit;
  const used = data?.used;
  const percentage = typeof limit === 'number' && limit > 0 && typeof remaining === 'number' ? Math.round((remaining / limit) * 100) : null;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
              tone === 'blue'
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                : 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
          </div>
        </div>
        {percentage !== null ? (
          <Badge tone={percentage <= 10 ? 'danger' : percentage <= 30 ? 'warning' : 'success'}>{percentage}% left</Badge>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-6">
        <QuotaRing remaining={remaining} limit={limit} tone={tone} />
        <div className="space-y-2 text-sm">
          <p className="text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">{remaining ?? '—'}</span> remaining
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Limit: {limit ?? 'not reported'}
            {typeof used === 'number' ? ` · Used: ${used}` : ''}
          </p>
          {typeof remaining === 'number' && remaining <= 5 ? (
            <p className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
              <TriangleAlert className="h-3.5 w-3.5" /> Running low
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

export function QuotaPage() {
  usePageTitle('Account Quota');
  const { readyAccount, loading: accountsLoading } = useWorkspace();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        setData(await api.quota({ account: accountRef.current?.name, force: silent }));
      } catch (requestError) {
        setError(requestError);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  const accountRef = useRef(readyAccount);
  accountRef.current = readyAccount;

  useEffect(() => {
    if (!accountsLoading && readyAccount) load();
    if (!accountsLoading && !readyAccount) setLoading(false);
  }, [accountsLoading, readyAccount, load]);

  if (loading || accountsLoading) return <PageSkeleton rows={2} />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Subscription"
        title="Account quota"
        description="Review the remaining allowance reported by the service for the selected credential. Quota values come directly from the CLI subscription endpoint."
        actions={
          readyAccount ? (
            <Button variant="secondary" onClick={() => load({ silent: true })} loading={refreshing}>
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} /> Refresh
            </Button>
          ) : null
        }
      />

      {!readyAccount ? (
        <EmptyState
          icon={ShieldAlert}
          title="No active account"
          description="Select a credential to request subscription quota. The app cannot infer quota without an authenticated account."
          action={
            <Link to="/accounts" className="btn-primary">
              Manage accounts
            </Link>
          }
        />
      ) : (
        <>
          {error ? (
            <ErrorAlert
              title={
                error.code === 'CREDENTIAL_EXPIRED'
                  ? 'Credentials were rejected'
                  : error.code === 'NO_ACTIVE_ACCOUNT'
                    ? 'No active account'
                    : 'Quota could not be loaded'
              }
              message={error.message}
              code={error.code}
              onRetry={() => load()}
              action={
                error.code === 'CREDENTIAL_EXPIRED' ? (
                  <div className="flex flex-wrap gap-2">
                    <Link to="/accounts" className="btn-secondary btn-sm">Manage accounts</Link>
                    <Link to="/verification" className="btn-secondary btn-sm">Registration guide</Link>
                  </div>
                ) : null
              }
            />
          ) : null}

          {data ? (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <QuotaCard
                  title="Search quota"
                  description="Used for profile lookups and batch searches."
                  data={data.search}
                  icon={Search}
                  tone="blue"
                />
                <QuotaCard
                  title="Number detail quota"
                  description="Used for tag lookups and number-detail requests."
                  data={data.numberDetail}
                  icon={Gauge}
                  tone="brand"
                />
              </div>

              <Card>
                <CardHeader title="Account and renewal" description="Reported by the service at the time of refresh." icon={CalendarClock} />
                <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
                  <div className="surface-muted p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Selected account</p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{data.account || readyAccount.name}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{readyAccount.phoneMasked || 'Phone not stored'}</p>
                  </div>
                  <div className="surface-muted p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Reset date</p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{data.renewDate || 'Not reported'}</p>
                    <p className="mt-0.5 text-xs text-slate-400">Returned as renewDate by the CLI</p>
                  </div>
                  <div className="surface-muted p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">Last refreshed</p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{formatDateTime(data.fetchedAt)}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{pluralize(2, 'quota type')} checked</p>
                  </div>
                </div>
              </Card>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">If quota looks wrong</p>
                <p className="mt-1.5">
                  The service can change its response schema. The CLI only prints <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">remainingCount</code>,{' '}
                  <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">limit</code>, and{' '}
                  <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">renewDate</code>. Fields that are absent are shown as
                  “not reported” instead of being guessed. A quota error is never retried automatically.
                </p>
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
