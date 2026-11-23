import { useEffect, useState } from 'react';
import { Ban, CheckCircle2, CircleDashed, Database, ExternalLink, FlaskConical, XCircle } from 'lucide-react';
import type { AnswerLanguagePreference, HealthResponse, SourcesOverview, ThemePreference } from '@insightly/shared';
import { ACCESS_METHOD_LABELS } from '../lib/format';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

function Option<T extends string>({
  name,
  value,
  current,
  label,
  onChange,
}: {
  name: string;
  value: T;
  current: T;
  label: string;
  onChange: (v: T) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
        current === value ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15' : 'border-black/10 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/5'
      }`}
    >
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onChange(value)} className="accent-brand-600" />
      {label}
    </label>
  );
}

export default function SettingsPage() {
  const { settings, updateSettings, refreshHistory } = useApp();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [sources, setSources] = useState<SourcesOverview | null>(null);
  const [sourcesError, setSourcesError] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth({ ok: false, database: false, dataMode: 'real' }));
    api
      .sources()
      .then(setSources)
      .catch(() => setSourcesError(true));
  }, []);

  const save = async (patch: Parameters<typeof updateSettings>[0]) => {
    try {
      await updateSettings(patch);
      setStatus('Saved');
      setTimeout(() => setStatus(null), 1500);
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const reset = async () => {
    if (!window.confirm('Delete ALL conversations and load the sample demo conversations? This cannot be undone.')) return;
    setResetting(true);
    try {
      await api.resetDemo();
      refreshHistory();
      setStatus('Sample demos loaded');
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        {status && <span className="text-sm text-[var(--text-secondary)]">{status}</span>}
      </div>

      <section className="card space-y-3">
        <h2 className="card-title">Answer language</h2>
        <p className="muted text-sm">Language for research answers. Reviews always keep their original language.</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['auto', 'Same as my question'],
              ['en', 'English'],
              ['id', 'Bahasa Indonesia'],
            ] as [AnswerLanguagePreference, string][]
          ).map(([v, l]) => (
            <Option key={v} name="lang" value={v} current={settings.answerLanguage} label={l} onChange={(x) => save({ answerLanguage: x })} />
          ))}
        </div>
        <p className="text-xs text-[var(--text-muted)]">Applies to new questions.</p>
      </section>

      <section className="card space-y-3">
        <h2 className="card-title">Theme</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['system', 'System'],
              ['light', 'Light'],
              ['dark', 'Dark'],
            ] as [ThemePreference, string][]
          ).map(([v, l]) => (
            <Option key={v} name="theme" value={v} current={settings.theme} label={l} onChange={(x) => save({ theme: x })} />
          ))}
        </div>
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="card-title">Data sources</h2>
          <p className="muted mt-1 text-sm">
            Insightly picks relevant sources for each question automatically. Sources that need credentials are enabled in the
            server's <code className="rounded bg-black/5 px-1 text-xs dark:bg-white/10">.env</code> file.
          </p>
        </div>
        {sources === null ? (
          <p className="text-sm text-[var(--text-muted)]">{sourcesError ? 'Could not load source settings — is the API running?' : 'Loading…'}</p>
        ) : (
          <>
            {sources.dataMode === 'sample' && (
              <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-100">
                <FlaskConical size={15} /> The server is in sample mode (DATA_MODE=sample): new questions use synthetic data.
              </p>
            )}
            <ul className="divide-y divide-black/5 dark:divide-white/10">
              {sources.connectors.map((c) => (
                <li key={c.id} className="flex items-start gap-3 py-2.5">
                  {c.configured ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-green-700 dark:text-green-400" aria-label="enabled" />
                  ) : (
                    <CircleDashed size={16} className="mt-0.5 shrink-0 text-[var(--text-muted)]" aria-label="not configured" />
                  )}
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={c.homepage} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium hover:underline">
                        {c.name} <ExternalLink size={11} className="text-[var(--text-muted)]" />
                      </a>
                      <span className="chip muted">{ACCESS_METHOD_LABELS[c.accessMethod]}</span>
                      <span className="text-xs text-[var(--text-muted)]">{c.configured ? 'Enabled' : `Set ${c.requiredEnv.join(', ')}`}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{c.description}</p>
                  </div>
                </li>
              ))}
            </ul>
            <details className="text-sm">
              <summary className="cursor-pointer text-[var(--text-secondary)]">Not available ({sources.unsupported.length})</summary>
              <ul className="mt-2 space-y-2">
                {sources.unsupported.map((u) => (
                  <li key={u.id} className="flex gap-2">
                    <Ban size={14} className="mt-0.5 shrink-0 text-[var(--text-muted)]" />
                    <span>
                      <span className="font-medium">{u.name}</span>
                      <span className="text-[var(--text-secondary)]"> — {u.reason}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
            <p className="text-xs text-[var(--text-muted)]">AI summaries: {sources.aiProvider}</p>
          </>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="card-title">System</h2>
        <div className="flex items-center gap-2 text-sm">
          <Database size={15} className="text-[var(--text-muted)]" />
          PostgreSQL:
          {health === null ? (
            <span className="text-[var(--text-muted)]">checking…</span>
          ) : health.database ? (
            <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400">
              <CheckCircle2 size={14} /> connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-red-600">
              <XCircle size={14} /> unavailable
            </span>
          )}
        </div>
        <button className="btn-ghost -ml-3 px-3 hover:text-red-600" onClick={reset} disabled={resetting}>
          <FlaskConical size={15} /> {resetting ? 'Loading…' : 'Reset and load sample demos'}
        </button>
      </section>
    </div>
  );
}
