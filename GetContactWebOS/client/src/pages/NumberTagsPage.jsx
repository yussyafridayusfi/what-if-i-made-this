import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock3, Hash, Search, ShieldAlert, Tags as TagsIcon } from 'lucide-react';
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
import { cn } from '../utils/cn.js';

export function NumberTagsPage() {
  usePageTitle('Number Tags');
  const { readyAccount, loading: accountsLoading } = useWorkspace();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('');

  const handleLookup = async ({ phone }) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setFilter('');
    try {
      setResult(await api.lookupTags({ phone }));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  const tags = useMemo(() => {
    const items = [...(result?.tags || [])].sort((a, b) => (b.count || 0) - (a.count || 0));
    if (!filter.trim()) return items;
    const query = filter.trim().toLowerCase();
    return items.filter((tag) => tag.tag.toLowerCase().includes(query));
  }, [result, filter]);

  const maxCount = useMemo(() => Math.max(...(result?.tags || []).map((tag) => tag.count || 0), 1), [result]);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Tag lookup"
        title="Number tags"
        description="Look up the names and tags other people may have saved for a number. Tag availability depends entirely on what the service returns."
      />

      {!accountsLoading && !readyAccount ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">No active account</p>
              <p className="mt-0.5 opacity-80">Select a credential before requesting tag data.</p>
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
            <CardHeader title="Search tags" description="Uses the number-detail lookup from the CLI." icon={TagsIcon} />
            <div className="p-5 sm:p-6">
              <PhoneLookupForm
                onLookup={handleLookup}
                loading={loading}
                disabled={!readyAccount}
                buttonLabel="Look up tags"
              />
            </div>
          </Card>

          <Card className="p-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:p-6">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">About tags</p>
            <p className="mt-2">
              Tags are community-provided labels. They may be incomplete, outdated, or absent even when a number exists.
              An empty list means the service returned no tags; it does not confirm anything about the number.
            </p>
            <p className="mt-2">
              This interface does not attempt to enrich, scrape, or cross-reference results from other sources.
            </p>
          </Card>
        </div>

        <div className="space-y-6">
          {loading ? (
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-7 w-44" />
                </div>
                <Skeleton className="h-9 w-28" />
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {Array.from({ length: 9 }).map((_, index) => (
                  <Skeleton key={index} className="h-9 w-24 rounded-full" />
                ))}
              </div>
            </Card>
          ) : null}

          {!loading && error ? (
            <ErrorAlert
              title={error.code === 'CAPTCHA_REQUIRED' ? 'Account temporarily blocked' : 'Tag lookup failed'}
              message={error.message}
              code={error.code}
              action={
                error.code === 'CAPTCHA_REQUIRED' ? (
                  <Link to="/verification" className="btn-secondary btn-sm">
                    Open CAPTCHA
                  </Link>
                ) : null
              }
            />
          ) : null}

          {!loading && !error && !result ? (
            <Card className="min-h-[430px] p-6">
              <EmptyState
                icon={TagsIcon}
                title="No tag search yet"
                description="Enter a number to see every tag included in the service response, ordered by reported count."
                className="h-full border-0"
              />
            </Card>
          ) : null}

          {!loading && result ? (
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white p-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Tags for</p>
                    <h2 className="mt-1 font-mono text-lg font-semibold text-slate-950 dark:text-white">{result.phone}</h2>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Badge tone="brand">
                        <Hash className="h-3 w-3" /> {result.tagCount ?? tags.length} tags
                      </Badge>
                      {result.account ? <Badge>{result.account}</Badge> : null}
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock3 className="h-3.5 w-3.5" /> {formatDateTime(result.fetchedAt)}
                      </span>
                    </div>
                  </div>
                  <CopyButton value={result} label="Copy JSON" />
                </div>
              </div>

              {result.tags?.length ? (
                <>
                  <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="relative w-full sm:max-w-xs">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={filter}
                        onChange={(event) => setFilter(event.target.value)}
                        placeholder="Filter tags…"
                        className="input-field py-2 pl-9 text-xs"
                        aria-label="Filter tags"
                      />
                    </div>
                    <p className="text-xs text-slate-400">
                      Showing {tags.length} of {result.tags.length}
                    </p>
                  </div>
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag, index) => (
                        <span key={`${tag.tag}-${index}`} className="tag-chip max-w-full">
                          <span className="truncate">{tag.tag}</span>
                          {tag.count ? (
                            <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              ×{tag.count}
                            </span>
                          ) : null}
                        </span>
                      ))}
                    </div>

                    {tags.length === 0 ? (
                      <EmptyState
                        compact
                        icon={Search}
                        title="No tags match that filter"
                        description="Clear the filter to see all returned tags."
                        action={
                          <button type="button" className="btn-secondary btn-sm" onClick={() => setFilter('')}>
                            Clear filter
                          </button>
                        }
                      />
                    ) : null}

                    <div className="mt-7">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">By reported count</p>
                      <div className="space-y-2.5">
                        {tags.slice(0, 10).map((tag, index) => (
                          <div key={`${tag.tag}-bar-${index}`} className="flex items-center gap-3">
                            <span className="w-32 shrink-0 truncate text-xs text-slate-600 dark:text-slate-300">{tag.tag}</span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className={cn('h-full rounded-full bg-brand-500')}
                                style={{ width: `${Math.max(((tag.count || 0) / maxCount) * 100, tag.count ? 4 : 0)}%` }}
                              />
                            </div>
                            <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-slate-400">
                              {tag.count ?? '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-5 sm:p-6">
                  <EmptyState
                    compact
                    icon={TagsIcon}
                    title="No tags returned"
                    description="The service returned an empty tag list for this number. This is not an error, and the app cannot infer tags from other sources."
                  />
                </div>
              )}

              {result.historyId ? (
                <div className="border-t border-slate-100 px-5 py-3.5 text-xs text-slate-400 dark:border-slate-800 sm:px-6">
                  Saved to local history ·{' '}
                  <Link to={`/history/${result.historyId}`} className="font-medium text-brand-700 hover:underline dark:text-brand-400">
                    View stored result
                  </Link>
                </div>
              ) : null}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
