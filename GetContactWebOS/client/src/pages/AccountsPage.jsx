import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CirclePlus,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { api } from '../services/api.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Card, CardHeader } from '../components/ui/Card.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorAlert } from '../components/ui/ErrorAlert.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Input, Textarea } from '../components/ui/Field.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { cn } from '../utils/cn.js';

const emptyForm = {
  name: '',
  phone: '',
  token: '',
  finalKey: '',
  deviceId: '',
  description: '',
};

export function AccountsPage() {
  usePageTitle('Accounts');
  const { accounts, active, loading, error, refresh } = useWorkspace();
  const { notify } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [showSecrets, setShowSecrets] = useState(false);
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [activation, setActivation] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [actionError, setActionError] = useState(null);

  const activeCount = useMemo(() => accounts.filter((account) => account.active).length, [accounts]);

  const openAdd = () => {
    setForm(emptyForm);
    setFormError(null);
    setFieldErrors({});
    setShowSecrets(false);
    setAddOpen(true);
  };

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Account alias is required.';
    else if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/.test(form.name.trim())) {
      next.name = 'Use letters, numbers, spaces, dots, dashes, or underscores.';
    }
    if (!form.token.trim() || form.token.trim().length < 8) next.token = 'Token must be at least 8 characters.';
    if (!/^[a-fA-F0-9]{64}$/.test(form.finalKey.trim())) next.finalKey = 'Final key must be exactly 64 hex characters.';
    if (form.deviceId.trim() && !/^[A-Za-z0-9_-]{8,128}$/.test(form.deviceId.trim())) {
      next.deviceId = 'Device ID must be 8-128 letters, numbers, dashes, or underscores.';
    }
    if (form.description.length > 200) next.description = 'Description must be 200 characters or fewer.';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleAdd = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setAdding(true);
    setFormError(null);
    try {
      await api.addAccount({
        name: form.name.trim(),
        phone: form.phone.trim(),
        token: form.token.trim(),
        finalKey: form.finalKey.trim(),
        deviceId: form.deviceId.trim() || undefined,
        description: form.description.trim(),
      });
      await refresh({ silent: true });
      setAddOpen(false);
      setForm(emptyForm);
      notify({
        type: 'success',
        title: 'Account saved',
        message: 'The credential is stored locally by the Python CLI. No secret was returned to the browser.',
      });
    } catch (requestError) {
      setFormError(requestError);
    } finally {
      setAdding(false);
    }
  };

  const activate = async (name) => {
    setActivation(name);
    setActionError(null);
    try {
      await api.activateAccount(name);
      await refresh({ silent: true });
      notify({ type: 'success', title: 'Active account changed', message: `Now using “${name}”.` });
    } catch (requestError) {
      setActionError(requestError);
    } finally {
      setActivation(null);
    }
  };

  const remove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    setActionError(null);
    try {
      await api.removeAccount(removeTarget.name);
      await refresh({ silent: true });
      notify({ type: 'success', title: 'Account removed', message: `“${removeTarget.name}” was removed from the local credential store.` });
      setRemoveTarget(null);
    } catch (requestError) {
      setActionError(requestError);
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  if (loading) return <PageSkeleton rows={2} />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Credential store"
        title="Accounts"
        description="Manage the credentials stored by the Python CLI. Secrets are write-only in this interface: they are never returned to the browser after saving."
        actions={
          <>
            <Link to="/verification" className="btn-secondary">
              <Sparkles className="h-4 w-4" /> Guided registration
            </Link>
            <Button onClick={openAdd}>
              <CirclePlus className="h-4 w-4" /> Add account
            </Button>
          </>
        }
      />

      {error ? <ErrorAlert title="Accounts could not be loaded" message={error} /> : null}
      {actionError ? <ErrorAlert title="Account action failed" message={actionError.message} code={actionError.code} /> : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader
            title="Configured accounts"
            description={`${accounts.length} local credential${accounts.length === 1 ? '' : 's'} · ${activeCount} active`}
            icon={Users}
          />
          {accounts.length ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.map((account) => (
                <div key={account.name} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      className={cn(
                        'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                        account.active
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                      )}
                    >
                      <UserRound className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{account.name}</p>
                        {account.active ? <Badge tone="success"><Check className="h-3 w-3" /> Active</Badge> : <Badge>Stored</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {account.phoneMasked || 'Phone number not stored'}
                        {account.description ? ` · ${account.description}` : ''}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">Secrets are masked and cannot be retrieved.</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!account.active ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => activate(account.name)}
                        loading={activation === account.name}
                        disabled={Boolean(activation)}
                      >
                        Use this account
                      </Button>
                    ) : null}
                    <Button variant="ghost" size="sm" onClick={() => setRemoveTarget(account)} className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40">
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 sm:p-6">
              <EmptyState
                icon={KeyRound}
                title="No credentials configured"
                description="Add a token and final key you already own, or use the guided WhatsApp registration flow to create a new credential."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <button type="button" className="btn-primary" onClick={openAdd}>Add account</button>
                    <Link to="/verification" className="btn-secondary">Registration guide</Link>
                  </div>
                }
              />
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">How secrets are handled</p>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  <li>Tokens and final keys are sent to the local Node server, then to the Python CLI over stdin.</li>
                  <li>They are stored in the CLI credential file with restrictive permissions where supported.</li>
                  <li>No secret is returned by the API or placed in browser storage.</li>
                  <li>Removing an account does not delete local results automatically.</li>
                </ul>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Selected account</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-brand-700 dark:text-brand-300">
              {accounts.find((account) => account.name === active)?.name || 'None'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              All lookup screens and batch jobs use the active account unless the API is called with an explicit alias.
            </p>
            <Link to="/quota" className="btn-secondary btn-sm mt-4 w-full">Check quota</Link>
          </Card>
        </div>
      </div>

      <Modal
        open={addOpen}
        onClose={() => (adding ? null : setAddOpen(false))}
        title="Add an existing account"
        description="Use only credentials you own or are explicitly authorized to control."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)} disabled={adding}>Cancel</Button>
            <Button onClick={handleAdd} loading={adding} disabled={adding}>Save account</Button>
          </>
        }
      >
        <form onSubmit={handleAdd} className="space-y-5" noValidate>
          {formError ? <ErrorAlert title="Could not save account" message={formError.message} code={formError.code} /> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Account alias"
              name="account-name"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              placeholder="e.g. research-account"
              hint="Local label only; not sent to the service."
              error={fieldErrors.name}
              required
            />
            <Input
              label="WhatsApp phone (optional)"
              name="account-phone"
              type="tel"
              value={form.phone}
              onChange={(event) => update('phone', event.target.value)}
              placeholder="+628123456789"
              hint="Local 08… or international + format."
              error={fieldErrors.phone}
            />
          </div>

          <Input
            label="Token"
            name="account-token"
            type={showSecrets ? 'text' : 'password'}
            value={form.token}
            onChange={(event) => update('token', event.target.value)}
            placeholder="Paste the account token"
            autoComplete="off"
            spellCheck={false}
            error={fieldErrors.token}
            required
          />
          <Input
            label="Final key"
            name="final-key"
            type={showSecrets ? 'text' : 'password'}
            value={form.finalKey}
            onChange={(event) => update('finalKey', event.target.value)}
            placeholder="64 hexadecimal characters"
            autoComplete="off"
            spellCheck={false}
            hint="The AES key derived during registration."
            error={fieldErrors.finalKey}
            required
          />
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setShowSecrets((current) => !current)} className="btn-ghost btn-sm">
              {showSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showSecrets ? 'Mask secrets' : 'Show secrets while typing'}
            </button>
            <span className="text-[11px] text-slate-400">Secrets are never displayed again after saving.</span>
          </div>
          <Input
            label="Client device ID (optional)"
            name="device-id"
            value={form.deviceId}
            onChange={(event) => update('deviceId', event.target.value)}
            placeholder="Leave blank to generate"
            autoComplete="off"
            spellCheck={false}
            error={fieldErrors.deviceId}
            hint="8-128 letters, numbers, dashes, or underscores."
          />
          <Textarea
            label="Description (optional)"
            name="description"
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder="Why this account exists, or which number it belongs to."
            maxLength={200}
            error={fieldErrors.description}
            hint={`${form.description.length}/200 characters`}
          />

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            The token and final key together are effectively a password. Do not paste credentials from someone else, and
            do not share the local credential file.
          </div>

          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1}>Submit</button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={remove}
        title={`Remove “${removeTarget?.name || 'account'}”?`}
        description="This deletes the credential from the local CLI store. Existing result history is retained."
        confirmLabel="Remove account"
        loading={removing}
      >
        The active account will switch to another stored credential automatically, or become unset if none remain. This
        does not cancel any operation already in progress.
      </ConfirmDialog>
    </div>
  );
}
