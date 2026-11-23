import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck, TerminalSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Input } from '../components/ui/Field.jsx';
import { Brand } from '../layouts/Sidebar.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

const points = [
  {
    icon: LockKeyhole,
    title: 'Credentials stay local',
    text: 'Account tokens are stored by the Python CLI on this machine and are never returned to the browser.',
  },
  {
    icon: ShieldCheck,
    title: 'Signed local session',
    text: 'A short-lived, HTTP-only cookie protects this workspace. No account secret is stored in browser storage.',
  },
  {
    icon: TerminalSquare,
    title: 'Built on the original CLI',
    text: 'Lookups reuse the existing Python implementation instead of reimplementing its private API protocol.',
  },
];

export function LoginPage() {
  usePageTitle('Sign in');
  const { authenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (authenticated) {
      navigate(location.state?.from?.pathname || '/', { replace: true });
    }
  }, [authenticated, navigate, location.state]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!token.trim()) {
      setError('Enter the access token from your local .env file.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(token);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="absolute -right-32 top-20 h-80 w-80 rounded-full bg-brand-500/15 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold tracking-tight">GetContact WebOS</p>
              <p className="text-xs text-brand-200/70">Local research workspace</p>
            </div>
          </div>

          <div className="mt-16 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-300">A calmer command line</p>
            <h1 className="mt-4 text-balance text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">
              A focused interface for your own GetContact CLI workflow.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-brand-100/70">
              Phone lookups, tags, quotas, CAPTCHA handling, and guided WhatsApp verification — organized in one
              privacy-conscious local dashboard.
            </p>
          </div>

          <div className="mt-12 space-y-5">
            {points.map((point) => {
              const Icon = point.icon;
              return (
                <div key={point.title} className="flex gap-3.5">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-200">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{point.title}</p>
                    <p className="mt-0.5 max-w-md text-sm leading-relaxed text-brand-100/60">{point.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative mt-12 rounded-2xl border border-white/10 bg-white/5 p-4 text-xs leading-relaxed text-brand-100/60 backdrop-blur">
          This project is independent and not affiliated with GetContact. Use only accounts and phone numbers you are
          authorized to access, follow applicable privacy law, and respect the service&apos;s terms.
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-10 flex items-center justify-between lg:hidden">
            <Brand />
            <span className="badge-brand">Local</span>
          </div>

          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700 dark:text-brand-400">
              Restricted workspace
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Sign in to continue
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Use the access token configured as <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] dark:bg-slate-800">APP_ACCESS_TOKEN</code>{' '}
              in your local <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[12px] dark:bg-slate-800">.env</code> file.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label className="label-base" htmlFor="access-token">
                Access token
              </label>
              <div className="relative">
                <Input
                  id="access-token"
                  name="access-token"
                  type={showToken ? 'text' : 'password'}
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  placeholder="Paste your local access token"
                  autoComplete="current-password"
                  autoFocus
                  className="pr-12"
                  error={error || undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowToken((current) => !current)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label={showToken ? 'Hide access token' : 'Show access token'}
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="hint-base">The token is sent only to this local server and is not stored by the app.</p>
            </div>

            <Button type="submit" loading={loading} className="w-full" size="lg">
              {loading ? 'Verifying…' : 'Open workspace'}
            </Button>
          </form>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white/70 p-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-200">Before you begin</p>
            <p className="mt-1.5">
              This app can access personal data and requires private account credentials. It is intended for authorized,
              low-volume research only. Do not use it for mass collection, surveillance, or bypassing access controls.
            </p>
          </div>

          <p className="mt-8 text-center text-[11px] text-slate-400">
            GetContact WebOS · Independent project · Not affiliated with GetContact
          </p>
        </div>
      </section>
    </main>
  );
}
