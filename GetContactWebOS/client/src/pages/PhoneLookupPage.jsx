import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeInfo,
  CircleUserRound,
  Clock3,
  Hash,
  Mail,
  Phone,
  ShieldAlert,
  Tags as TagsIcon,
  UserRound,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { PhoneLookupForm } from '../components/PhoneLookupForm.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { CopyButton } from '../components/ui/CopyButton.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { formatDateTime } from '../utils/format.js';

const profileFields = [
  { key: 'displayName', label: 'Display name', icon: CircleUserRound },
  { key: 'name', label: 'First name', icon: UserRound },
  { key: 'surname', label: 'Surname', icon: UserRound },
  { key: 'email', label: 'Email', icon: Mail },
  { key: 'displayNumber', label: 'Display number', icon: Phone },
  { key: 'tagCount', label: 'Reported tag count', icon: Hash },
];

function FieldValue({ value }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-xs italic text-slate-400">Not provided by the service</span>;
  }
  return <span className="break-words text-sm font-medium text-slate-800 dark:text-slate-200">{String(value)}</span>;
}

function ResultSkeleton() {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-32" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-20 w-full" />
    </Card>
  );
}

export function PhoneLookupPage() {
  usePageTitle('Phone Lookup');
  const { readyAccount, loading: accountsLoading } = useWorkspace();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleLookup = async ({ phone }) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await api.lookupProfile({ phone });
      setResult(data);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  const tags = result?.tags || [];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Single lookup"
        title="Phone lookup"
        description="Retrieve the profile information the CLI supports: display name, name fields, tag count, and email when the service returns it."
      />

      {!accountsLoading && !readyAccount ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Add an account first</p>
              <p className="mt-0.5 opacity-80">Add credentials or register a number you control before looking up a number. The first credential is activated automatically.</p>
            </div>
          </div>
          <Link to="/accounts" className="btn-secondary btn-sm shrink-0">
            Manage accounts <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Search a number"
              description="The selected account is used for this request."
              icon={Phone}
            />
            <div className="p-5 sm:p-6">
              <PhoneLookupForm
                onLookup={handleLookup}
                loading={loading}
                disabled={!readyAccount}
                buttonLabel="Look up profile"
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <BadgeInfo className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">How to read the result</p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  <li>“Not provided by the service” means the field was absent from the response.</li>
                  <li>An empty result means the service returned no profile or tags — that is different from unavailable fields.</li>
                  <li>No request is retried automatically when the service returns an error.</li>
                </ul>
              </div>
            </div>
          </Card>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-200">Selected account</p>
            <p className="mt-1">
              {readyAccount ? `${readyAccount.name} · ${readyAccount.phoneMasked || 'phone not stored'}` : 'None selected'}
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {loading ? <ResultSkeleton /> : null}

          {!loading && error ? (
            <ErrorAlert
              title={error.code === 'CAPTCHA_REQUIRED' ? 'Account temporarily blocked' : 'Lookup failed'}
              message={error.message}
              code={error.code}
              action={
                <div className="flex flex-wrap gap-2">
                  {error.code === 'CAPTCHA_REQUIRED' ? (
                    <Link to="/verification" className="btn-secondary btn-sm">
                      Open CAPTCHA
                    </Link>
                  ) : null}
                  {error.code === 'NO_ACTIVE_ACCOUNT' ? (
                    <Link to="/accounts" className="btn-secondary btn-sm">
                      Manage accounts
                    </Link>
                  ) : null}
                  {error.code === 'QUOTA_EXHAUSTED' ? (
                    <Link to="/quota" className="btn-secondary btn-sm">
                      View quota
                    </Link>
                  ) : null}
                </div>
              }
            />
          ) : null}

          {!loading && !error && !result ? (
            <Card className="h-full min-h-[430px] p-6">
              <EmptyState
                icon={CircleUserRound}
                title="No lookup yet"
                description="Enter a phone number to retrieve the profile fields supported by the CLI. The result will appear here."
                className="h-full border-0"
              />
            </Card>
          ) : null}

          {!loading && result ? (
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white shadow-sm">
                      <CircleUserRound className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Profile result</p>
                      <h2 className="mt-1 break-words text-xl font-semibold text-slate-950 dark:text-white">
                        {result.profile?.displayName || 'No display name returned'}
                      </h2>
                      <p className="mt-1 font-mono text-sm text-slate-500 dark:text-slate-400">{result.phone}</p>
                    </div>
                  </div>
                  <CopyButton value={result} label="Copy JSON" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone="brand">Profile</Badge>
                  {result.account ? <Badge>{result.account}</Badge> : null}
                  <Badge tone={result.hasData ? 'success' : 'warning'}>
                    {result.hasData ? 'Data returned' : 'Empty result'}
                  </Badge>
                  {result.tagCount ? <Badge>{result.tagCount} tags</Badge> : null}
                  <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                    <Clock3 className="h-3.5 w-3.5" />
                    {formatDateTime(result.fetchedAt)}
                  </span>
                </div>
              </div>

              {!result.profilePresent && tags.length === 0 ? (
                <div className="p-5 sm:p-6">
                  <EmptyState
                    compact
                    icon={UserRound}
                    title="No profile data returned"
                    description="The service returned an empty result for this number. This is not an error, and it is different from individual fields being unavailable."
                  />
                </div>
              ) : (
                <>
                  <div className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
                    {profileFields.map((field) => {
                      const Icon = field.icon;
                      return (
                        <div key={field.key} className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            <Icon className="h-3.5 w-3.5" />
                            {field.label}
                          </p>
                          <div className="mt-1.5">
                            <FieldValue value={result.profile?.[field.key]} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-slate-100 p-5 dark:border-slate-800 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <TagsIcon className="h-4 w-4 text-slate-400" />
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Tags in this response</p>
                        <Badge>{tags.length}</Badge>
                      </div>
                      <Link to="/tags" className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">
                        Use tag lookup for a dedicated search
                      </Link>
                    </div>
                    {tags.length ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {tags.slice(0, 16).map((tag, index) => (
                          <span key={`${tag.tag}-${index}`} className="tag-chip">
                            {tag.tag}
                            {tag.count ? <span className="text-xs text-slate-400">×{tag.count}</span> : null}
                          </span>
                        ))}
                        {tags.length > 16 ? <span className="tag-chip">+{tags.length - 16} more</span> : null}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">No tags were included in this profile response.</p>
                    )}
                  </div>

                  {result.historyId ? (
                    <div className="border-t border-slate-100 px-5 py-3.5 text-xs text-slate-400 dark:border-slate-800 sm:px-6">
                      Saved to local history ·{' '}
                      <Link to={`/history/${result.historyId}`} className="font-medium text-brand-700 hover:underline dark:text-brand-400">
                        View stored result
                      </Link>
                    </div>
                  ) : null}

                  <details className="border-t border-slate-100 dark:border-slate-800">
                    <summary className="cursor-pointer px-5 py-3.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 sm:px-6">
                      View raw result JSON
                    </summary>
                    <pre className="scrollbar-thin max-h-80 overflow-auto bg-slate-950 p-4 text-xs leading-relaxed text-slate-200">
                      {JSON.stringify(result, null, 2)}
                    </pre>
                  </details>
                </>
              )}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
