import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  Eye,
  KeyRound,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  ShieldEllipsis,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { usePolling } from '../hooks/usePolling.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Tabs } from '../components/ui/Tabs.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Input, Select } from '../components/ui/Field.jsx';
import { Badge, StatusBadge } from '../components/ui/Badge.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { CopyButton } from '../components/ui/CopyButton.jsx';
import { COUNTRIES, flagForCountry, normalizePhone } from '../utils/phone.js';
import { formatDateTime } from '../utils/format.js';

const ACTIVE_REGISTRATION = new Set(['starting', 'awaiting_confirmation', 'verifying']);

function CaptchaPanel() {
  const { readyAccount, loading: accountsLoading } = useWorkspace();
  const { notify } = useToast();
  const [captcha, setCaptcha] = useState(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(null);
  const [verified, setVerified] = useState(false);

  const start = async () => {
    setLoading(true);
    setError(null);
    setVerified(false);
    setCaptcha(null);
    setAnswer('');
    try {
      setCaptcha(await api.captchaStart({}));
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!captcha || !answer.trim()) return;
    setVerifying(true);
    setError(null);
    try {
      const data = await api.captchaVerify({ captchaId: captcha.captchaId, answer: answer.trim() });
      setCaptcha((current) => ({
        ...current,
        image: data.image || current.image,
        attempts: data.attempts,
        attemptsRemaining: data.attemptsRemaining,
      }));
      setAnswer('');
      if (data.verified) {
        setVerified(true);
        notify({ type: 'success', title: 'CAPTCHA verified', message: 'You can retry your lookup now.' });
      } else if (data.exhausted) {
        notify({ type: 'warning', title: 'No attempts remain', message: 'Wait before starting another challenge.' });
      } else {
        notify({ type: 'warning', title: 'Code not accepted', message: data.message });
      }
    } catch (requestError) {
      setError(requestError);
    } finally {
      setVerifying(false);
    }
  };

  if (!accountsLoading && !readyAccount) {
    return (
      <EmptyState
        icon={KeyRound}
        title="An active account is required"
        description="CAPTCHA unblocking works against the credential currently selected by the CLI."
        action={<Link to="/accounts" className="btn-primary">Manage accounts</Link>}
      />
    );
  }

  if (verified) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-600 text-white">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h3 className="mt-4 text-lg font-semibold text-emerald-950 dark:text-emerald-100">CAPTCHA verified</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-emerald-800/80 dark:text-emerald-200/80">
          The account should be unblocked for now. Retry the lookup you were attempting. If the service blocks it again,
          wait before requesting another challenge.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/lookup" className="btn-secondary">Back to lookup</Link>
          <Button variant="secondary" onClick={start}>Start another challenge</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error ? <ErrorAlert title="CAPTCHA action failed" message={error.message} code={error.code} /> : null}

      {!captcha ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <Badge tone="warning"><ShieldEllipsis className="h-3 w-3" /> Temporary block</Badge>
              <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">Request a new CAPTCHA</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                Only use this if the account is yours and the service returned a rate-limit or CAPTCHA error. The app
                displays the challenge and submits the answer you type. It does not solve, outsource, or bypass it.
              </p>
            </div>
            <Button onClick={start} loading={loading} className="shrink-0">
              <RefreshCw className="h-4 w-4" /> Request CAPTCHA
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card className="overflow-hidden">
            <CardHeader title="CAPTCHA challenge" description="Read the image and type the characters exactly." icon={Eye} />
            <div className="flex min-h-[260px] items-center justify-center bg-slate-100 p-5 dark:bg-slate-950">
              <img
                src={captcha.image}
                alt="CAPTCHA challenge"
                className="max-h-64 max-w-full rounded-xl border border-slate-200 bg-white object-contain shadow-sm"
              />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-400 dark:border-slate-800 sm:px-6">
              <span>{captcha.account ? `Account: ${captcha.account}` : 'Active account'}</span>
              <span>{captcha.attemptsRemaining} attempts remaining</span>
            </div>
          </Card>

          <Card>
            <CardHeader title="Submit your answer" description="No answer is sent until you press the button." icon={ShieldCheck} />
            <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
              <Input
                label="CAPTCHA text"
                name="captcha-answer"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Type what you see"
                autoComplete="off"
                spellCheck={false}
                maxLength={32}
                autoFocus
                required
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={verifying} disabled={!answer.trim() || captcha.attemptsRemaining <= 0}>
                  Submit answer
                </Button>
                <Button variant="secondary" onClick={start} loading={loading} disabled={verifying}>
                  <RefreshCw className="h-4 w-4" /> New image
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                A wrong answer may return a new image. Attempts are limited to{' '}
                <strong>{captcha.attemptsRemaining + captcha.attempts}</strong> per challenge. There is no automatic retry
                loop.
              </p>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

function RegistrationPanel() {
  const { refresh: refreshAccounts } = useWorkspace();
  const { notify } = useToast();
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('ID');
  const [alias, setAlias] = useState('');
  const [registration, setRegistration] = useState(null);
  const [starting, setStarting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [error, setError] = useState(null);
  const [pollError, setPollError] = useState(null);
  const lastStatus = useRef(null);
  const selected = COUNTRIES.find((item) => item.code === country) || COUNTRIES[0];

  const registrationId = registration?.id;
  const active = Boolean(registration && ACTIVE_REGISTRATION.has(registration.status));

  const poll = useCallback(async () => {
    if (!registrationId) return;
    try {
      setRegistration(await api.registrationGet(registrationId));
      setPollError(null);
    } catch (requestError) {
      setPollError(requestError.message);
    }
  }, [registrationId]);

  usePolling(poll, 2000, active);

  useEffect(() => {
    let cancelled = false;
    api
      .registrationActive()
      .then((state) => {
        if (!cancelled && state) setRegistration(state);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!registration) return;
    if (registration.status !== lastStatus.current) {
      lastStatus.current = registration.status;
      if (registration.status === 'completed') {
        notify({
          type: 'success',
          title: 'Registration complete',
          message: registration.completedMessage || 'The credential was saved locally.',
        });
        refreshAccounts({ silent: true });
      }
      if (registration.status === 'failed' || registration.status === 'expired') {
        notify({
          type: 'error',
          title: registration.status === 'expired' ? 'Registration timed out' : 'Registration failed',
          message: registration.error || 'Review the instructions and start again.',
        });
      }
    }
  }, [registration, notify, refreshAccounts]);

  const start = async (event) => {
    event.preventDefault();
    const normalized = normalizePhone(phone, country);
    if (!normalized.ok) {
      setError(normalized.error);
      return;
    }
    setStarting(true);
    setError(null);
    setPollError(null);
    lastStatus.current = null;
    try {
      const state = await api.registrationStart({
        phone: normalized.phone,
        country,
        accountName: alias.trim() || undefined,
      });
      setRegistration(state);
      notify({
        type: 'info',
        title: 'Registration started',
        message: 'Waiting for the verification link. Keep this page open.',
      });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setStarting(false);
    }
  };

  const confirm = async () => {
    if (!registration) return;
    setConfirming(true);
    setError(null);
    try {
      setRegistration(await api.registrationConfirm(registration.id));
      notify({ type: 'info', title: 'Checking verification', message: 'The CLI is checking whether WhatsApp confirmed the message.' });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setConfirming(false);
    }
  };

  const cancel = async () => {
    if (!registration) return;
    setCancelling(true);
    try {
      setRegistration(await api.registrationCancel(registration.id));
      setCancelOpen(false);
      notify({ type: 'warning', title: 'Registration cancelled', message: 'No credential was saved by this attempt.' });
    } catch (requestError) {
      setError(requestError);
      setCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  if (!registration) {
    return (
      <div className="space-y-5">
        {error ? <ErrorAlert title="Registration could not start" message={error.message} code={error.code} /> : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card>
            <CardHeader
              title="Start a guided registration"
              description="Register a device and verify ownership of a WhatsApp number you control."
              icon={Smartphone}
            />
            <form onSubmit={start} className="space-y-5 p-5 sm:p-6" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Country"
                  name="reg-country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  disabled={starting}
                >
                  {COUNTRIES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {flagForCountry(item.code)} {item.label}
                    </option>
                  ))}
                </Select>
                <Input
                  label="WhatsApp number"
                  name="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder={selected.placeholder}
                  hint={country === 'ID' ? 'Local 08… is normalized to +62.' : 'Use + and the country code.'}
                  disabled={starting}
                  required
                />
              </div>
              <Input
                label="Account alias (optional)"
                name="reg-alias"
                value={alias}
                onChange={(event) => setAlias(event.target.value)}
                placeholder="e.g. my-account"
                hint="A neutral alias avoids using your phone number as the credential name."
                disabled={starting}
              />
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                <p className="font-semibold text-slate-800 dark:text-slate-100">This flow requires manual WhatsApp action</p>
                <p className="mt-1.5">
                  The CLI will generate a WhatsApp message link and code. You must send that message from the number above.
                  This app does not send messages, read your WhatsApp account, or bypass ownership verification.
                </p>
              </div>
              <Button type="submit" loading={starting} disabled={!phone.trim()}>
                <MessageCircle className="h-4 w-4" /> Start registration
              </Button>
            </form>
          </Card>

          <div className="space-y-5">
            <Card className="p-5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">What you will need</p>
              <ul className="mt-3 space-y-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {[
                  'The WhatsApp number you control and can access right now.',
                  'WhatsApp installed on a device where you can send the generated message.',
                  'A few minutes to complete verification while this page stays open.',
                ].map((item, index) => (
                  <li key={item} className="flex gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-[10px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                      {index + 1}
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </Card>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              <p className="font-semibold">Only register a number you own</p>
              <p className="mt-1">
                Registration creates a credential tied to the WhatsApp number. Do not attempt to verify a number you do not
                control.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const finished = ['completed', 'failed', 'cancelled', 'expired'].includes(registration.status);

  return (
    <div className="space-y-5">
      {error ? <ErrorAlert title="Registration action failed" message={error.message} code={error.code} /> : null}
      {pollError ? <ErrorAlert title="Could not refresh registration status" message={pollError} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Registration progress"
              description={`Alias: ${registration.accountName} · ${registration.phoneMasked}`}
              icon={MessageCircle}
              action={<StatusBadge status={registration.status} />}
            />
            <div className="p-5 sm:p-6">
              {registration.status === 'starting' ? (
                <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
                  <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" />
                  <p>Preparing the device registration and requesting a WhatsApp verification link…</p>
                </div>
              ) : null}

              {registration.status === 'awaiting_confirmation' ? (
                <div className="space-y-5">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                    <p className="font-semibold">Send the WhatsApp message now</p>
                    <p className="mt-1 text-xs leading-relaxed opacity-80">
                      Use the link below from the WhatsApp number being verified. Wait until WhatsApp shows two checkmarks,
                      then confirm below.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="surface-muted p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Verification code</p>
                      <p className="mt-2 break-all font-mono text-lg font-semibold text-slate-900 dark:text-white">
                        {registration.instructions.code || 'Not provided'}
                      </p>
                      {registration.instructions.code ? (
                        <CopyButton value={registration.instructions.code} label="Copy code" className="mt-3" />
                      ) : null}
                    </div>
                    <div className="surface-muted p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">WhatsApp link</p>
                      {registration.instructions.link ? (
                        <a
                          href={registration.instructions.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-start gap-1.5 break-all text-sm font-medium text-brand-700 hover:underline dark:text-brand-400"
                        >
                          Open the generated message <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        </a>
                      ) : (
                        <p className="mt-2 text-sm text-slate-500">Waiting for the link…</p>
                      )}
                      {registration.instructions.link ? (
                        <CopyButton value={registration.instructions.link} label="Copy link" className="mt-3" />
                      ) : null}
                    </div>
                  </div>

                  <Button onClick={confirm} loading={confirming} disabled={!registration.canConfirm}>
                    <CheckCircle2 className="h-4 w-4" /> I sent the message — check verification
                  </Button>
                </div>
              ) : null}

              {registration.status === 'verifying' ? (
                <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-4 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
                  <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" />
                  <p>Checking whether WhatsApp verification completed. This can take a few moments.</p>
                </div>
              ) : null}

              {registration.status === 'completed' ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-semibold">Credential created</p>
                      <p className="mt-1 text-xs leading-relaxed opacity-80">
                        {registration.completedMessage || `Account “${registration.accountName}” was saved locally.`}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link to="/accounts" className="btn-secondary btn-sm">View accounts</Link>
                        <Link to="/quota" className="btn-secondary btn-sm">Check quota</Link>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {['failed', 'expired'].includes(registration.status) ? (
                <ErrorAlert
                  title={registration.status === 'expired' ? 'Registration timed out' : 'Registration failed'}
                  message={registration.error || 'The credential was not saved.'}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => setRegistration(null)}>
                      Start a new attempt
                    </Button>
                  }
                />
              ) : null}

              {registration.status === 'cancelled' ? (
                <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <p className="font-semibold">Registration cancelled</p>
                  <p className="mt-1 text-xs">No credential was added by this attempt.</p>
                  <Button variant="secondary" size="sm" className="mt-3" onClick={() => setRegistration(null)}>
                    Start again
                  </Button>
                </div>
              ) : null}

              {active ? (
                <Button variant="ghost" size="sm" className="mt-5 text-rose-600 dark:text-rose-400" onClick={() => setCancelOpen(true)}>
                  <XCircle className="h-3.5 w-3.5" /> Cancel registration
                </Button>
              ) : null}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Progress log</p>
            <ol className="space-y-3">
              {(registration.stages || []).map((stage, index) => (
                <li key={`${stage}-${index}`} className="flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                    <CheckCircle2 className="h-3 w-3" />
                  </span>
                  <span>{stage}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Session details</p>
            <dl className="mt-3 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400">Status</dt>
                <dd><StatusBadge status={registration.status} /></dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400">Account alias</dt>
                <dd className="text-right font-medium text-slate-700 dark:text-slate-200">{registration.accountName}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400">Phone</dt>
                <dd className="text-right font-mono text-slate-700 dark:text-slate-200">{registration.phoneMasked}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400">Started</dt>
                <dd className="text-right text-slate-700 dark:text-slate-200">{formatDateTime(registration.startedAt)}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400">Expires</dt>
                <dd className="text-right text-slate-700 dark:text-slate-200">{formatDateTime(registration.expiresAt)}</dd>
              </div>
            </dl>
          </Card>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-200">Security notes</p>
            <ul className="mt-2 space-y-2">
              <li>Registration state disappears if the local server restarts.</li>
              <li>Only the account alias and masked phone are shown in this page.</li>
              <li>The generated token and final key are handled by the Python process and not exposed here.</li>
              <li>Do not share the verification link or code with anyone else.</li>
            </ul>
          </div>

          {!finished ? (
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <Clock3 className="h-3.5 w-3.5" /> Polling every 2 seconds while this session is active.
            </div>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancel}
        title="Cancel this registration?"
        description="The Python process will be stopped and no credential will be saved by this attempt."
        confirmLabel="Cancel registration"
        cancelLabel="Continue"
        loading={cancelling}
      >
        If the WhatsApp message was already sent, cancelling does not revoke anything. You can start a new attempt later.
      </ConfirmDialog>
    </div>
  );
}

export function VerificationPage() {
  usePageTitle('CAPTCHA & Verification');
  const [tab, setTab] = useState('captcha');

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Account recovery"
        title="CAPTCHA & verification"
        description="Handle a temporary rate-limit block or register a credential through the CLI's supported WhatsApp ownership flow."
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'captcha', label: 'CAPTCHA challenge', icon: ShieldEllipsis },
          { id: 'registration', label: 'Account registration', icon: Smartphone },
        ]}
      />

      {tab === 'captcha' ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <CaptchaPanel />
          <div className="space-y-5">
            <Card className="p-5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Why am I seeing this?</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                The upstream service returns HTTP 403 when it wants to slow down or challenge a client. This usually
                follows repeated or rapid requests. Solving the CAPTCHA restores access only for the account that
                received it.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                The app never retries automatically and never attempts to bypass this protection. Wait between requests and
                use a conservative batch delay.
              </p>
            </Card>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <p className="font-semibold text-slate-800 dark:text-slate-200">Still blocked?</p>
              <p className="mt-1.5">Check the quota page, wait longer between requests, or verify that the selected account is still valid.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/quota" className="btn-secondary btn-sm">Open quota</Link>
                <Link to="/accounts" className="btn-secondary btn-sm">Switch account</Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <RegistrationPanel />
      )}
    </div>
  );
}
