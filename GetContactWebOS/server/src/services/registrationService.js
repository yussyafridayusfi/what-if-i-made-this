import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';
import { maskPhone } from '../utils/phone.js';

const ACTIVE_STATUSES = new Set(['starting', 'awaiting_confirmation', 'verifying']);
const SECRET_LINE = /^\s*(clientDeviceId|finalKey|token)\s*:/i;
const LINK_PATTERN = /^\s*link\s*:\s*(.+)$/i;
const CODE_PATTERN = /^\s*code\s*:\s*(.+)$/i;
const ERROR_PATTERN = /^(?:Error|Unexpected error)\s*:\s*(.+)$/i;

function safeError(message) {
  return String(message || 'Registration failed.')
    .replace(/[a-fA-F0-9]{64,}/g, '[redacted]')
    .replace(/\s+/g, ' ')
    .slice(0, 400);
}

function safeLink(value) {
  const trimmed = String(value || '').trim();
  if (!/^(https?:\/\/|whatsapp:\/\/)/i.test(trimmed)) return null;
  return trimmed.slice(0, 2048);
}

function safeCode(value) {
  const trimmed = String(value || '').trim();
  return /^[A-Za-z0-9-]{1,64}$/.test(trimmed) ? trimmed : null;
}

export class RegistrationService {
  constructor({ config }) {
    this.config = config;
    this.registrations = new Map();
    this.activeId = null;
  }

  publicState(state) {
    return {
      id: state.id,
      status: state.status,
      phoneMasked: state.phoneMasked,
      accountName: state.accountName,
      instructions: state.instructions,
      stages: state.stages,
      startedAt: state.startedAt,
      updatedAt: state.updatedAt,
      finishedAt: state.finishedAt,
      expiresAt: state.expiresAt,
      error: state.error,
      completedMessage: state.completedMessage,
      canConfirm: state.status === 'awaiting_confirmation',
    };
  }

  activeRegistration() {
    if (!this.activeId) return null;
    const state = this.registrations.get(this.activeId);
    if (!state || !ACTIVE_STATUSES.has(state.status)) return null;
    return state;
  }

  start({ phone, accountName } = {}) {
    const existing = this.activeRegistration();
    if (existing) {
      throw ApiError.conflict(
        'REGISTRATION_ACTIVE',
        'A registration is already in progress. Finish or cancel it before starting another.',
      );
    }

    const name = accountName || `account-${crypto.randomBytes(3).toString('hex')}`;
    if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/.test(name)) {
      throw ApiError.badRequest(
        'INVALID_ACCOUNT_NAME',
        'Account alias must be 1-64 letters, numbers, spaces, dots, dashes, or underscores.',
      );
    }

    const id = crypto.randomUUID();
    const now = new Date();
    const state = {
      id,
      status: 'starting',
      phoneMasked: maskPhone(phone),
      accountName: name,
      instructions: { link: null, code: null },
      stages: ['Preparing device registration'],
      startedAt: now.toISOString(),
      updatedAt: now.toISOString(),
      finishedAt: null,
      expiresAt: new Date(now.getTime() + this.config.registrationTimeoutMs).toISOString(),
      error: null,
      completedMessage: null,
      child: null,
      buffer: '',
      stderrBuffer: '',
      errorSeen: null,
      timeout: null,
    };
    this.registrations.set(id, state);
    this.activeId = id;

    const child = spawn(
      this.config.pythonBin,
      [this.config.pythonGtc, 'generate', phone, '--name', name],
      {
        cwd: this.config.pythonCliDir,
        env: {
          ...process.env,
          GTC_CONFIG_DIR: this.config.gtcConfigDir,
          GTC_RESULTS_DIR: this.config.gtcResultsDir,
          PYTHONUNBUFFERED: '1',
          PYTHONIOENCODING: 'utf-8',
          PYTHONUTF8: '1',
        },
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );
    state.child = child;

    const touch = () => {
      state.updatedAt = new Date().toISOString();
    };
    const addStage = (label) => {
      if (!label || state.stages.includes(label)) return;
      state.stages.push(label);
      if (state.stages.length > 8) state.stages.shift();
      touch();
    };

    const consumeLines = (chunk) => {
      state.buffer += chunk;
      if (state.buffer.length > 100_000) state.buffer = state.buffer.slice(-20_000);
      let newline;
      while ((newline = state.buffer.indexOf('\n')) >= 0) {
        const raw = state.buffer.slice(0, newline);
        state.buffer = state.buffer.slice(newline + 1);
        const line = raw.replace(/\r$/, '').trim();
        if (!line || SECRET_LINE.test(line)) continue;
        const link = line.match(LINK_PATTERN);
        if (link) {
          state.instructions.link = safeLink(link[1]);
          touch();
          continue;
        }
        const code = line.match(CODE_PATTERN);
        if (code) {
          state.instructions.code = safeCode(code[1]);
          touch();
          continue;
        }
        if (/^ok\s+\/v2\.8\//.test(line)) {
          addStage(line.replace(/^ok\s+/, 'Completed '));
          continue;
        }
        if (/Send the WhatsApp verification message/i.test(line)) {
          addStage('Waiting for WhatsApp verification link');
          continue;
        }
        const completed = line.match(/Verified (.+?)\. Saved as '(.+?)'/i);
        if (completed) {
          state.completedMessage = `WhatsApp ownership verified. Account saved as "${completed[2]}".`;
          addStage('Credential saved locally');
        }
      }
      if (
        state.status === 'starting' &&
        state.buffer.includes('Press Enter after WhatsApp shows two checkmarks')
      ) {
        if (state.instructions.link && state.instructions.code) {
          state.status = 'awaiting_confirmation';
          state.buffer = '';
          addStage('Waiting for your confirmation');
        }
      }
    };

    const consumeError = (chunk) => {
      state.stderrBuffer += chunk;
      if (state.stderrBuffer.length > 100_000) state.stderrBuffer = state.stderrBuffer.slice(-20_000);
      let newline;
      while ((newline = state.stderrBuffer.indexOf('\n')) >= 0) {
        const raw = state.stderrBuffer.slice(0, newline);
        state.stderrBuffer = state.stderrBuffer.slice(newline + 1);
        const line = raw.replace(/\r$/, '').trim();
        const error = line.match(ERROR_PATTERN);
        if (error) state.errorSeen = safeError(error[1]);
      }
    };

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', consumeLines);
    child.stderr.on('data', consumeError);
    child.stdin.on('error', () => {});

    child.on('error', (error) => {
      if (!ACTIVE_STATUSES.has(state.status)) return;
      state.status = 'failed';
      state.finishedAt = new Date().toISOString();
      state.error =
        error.code === 'ENOENT'
          ? 'Python was not found. Run "npm run setup:python" and check PYTHON_BIN.'
          : 'The registration process could not start.';
      touch();
      this.clearActive(state);
    });

    child.on('close', (code) => {
      clearTimeout(state.timeout);
      if (!ACTIVE_STATUSES.has(state.status)) return;
      state.finishedAt = new Date().toISOString();
      if (code === 0) {
        state.status = 'completed';
        state.error = null;
        state.completedMessage =
          state.completedMessage ||
          `Account "${state.accountName}" was verified and saved locally.`;
        addStage('Registration complete');
      } else {
        state.status = 'failed';
        state.error =
          state.errorSeen ||
          'Registration did not complete. WhatsApp ownership may not have been verified, or the service rejected the request.';
      }
      touch();
      this.clearActive(state);
    });

    state.timeout = setTimeout(() => {
      if (!ACTIVE_STATUSES.has(state.status)) return;
      state.status = 'expired';
      state.finishedAt = new Date().toISOString();
      state.error = 'Registration timed out. Start again if you still control the WhatsApp number.';
      try {
        child.kill('SIGTERM');
      } catch {
        // Process may already be gone.
      }
      touch();
      this.clearActive(state);
    }, this.config.registrationTimeoutMs);
    state.timeout.unref?.();

    return this.publicState(state);
  }

  clearActive(state) {
    if (this.activeId === state.id) this.activeId = null;
    state.child = null;
    clearTimeout(state.timeout);
    setTimeout(() => {
      if (!ACTIVE_STATUSES.has(state.status) && Date.now() - new Date(state.updatedAt).getTime() > 30 * 60 * 1000) {
        this.registrations.delete(state.id);
      }
    }, 31 * 60 * 1000).unref?.();
  }

  active() {
    const state = this.activeRegistration();
    return state ? this.publicState(state) : null;
  }

  get(id) {
    const state = this.registrations.get(id);
    if (!state) throw ApiError.notFound('That registration session no longer exists.');
    return this.publicState(state);
  }

  confirm(id) {
    const state = this.registrations.get(id);
    if (!state) throw ApiError.notFound('That registration session no longer exists.');
    if (state.status !== 'awaiting_confirmation') {
      throw ApiError.conflict(
        'REGISTRATION_NOT_READY',
        'Registration is not waiting for confirmation yet. Keep polling the status.',
      );
    }
    if (!state.child || !state.child.stdin.writable) {
      throw ApiError.conflict('REGISTRATION_PROCESS_GONE', 'The registration process is no longer available.');
    }
    state.status = 'verifying';
    state.updatedAt = new Date().toISOString();
    state.stages.push('Verification confirmation sent');
    try {
      state.child.stdin.write('\n');
    } catch {
      state.status = 'failed';
      state.error = 'The confirmation could not be sent to the registration process.';
      this.clearActive(state);
    }
    return this.publicState(state);
  }

  cancel(id) {
    const state = this.registrations.get(id);
    if (!state) throw ApiError.notFound('That registration session no longer exists.');
    if (!ACTIVE_STATUSES.has(state.status)) {
      throw ApiError.conflict('REGISTRATION_NOT_ACTIVE', 'This registration is not active.');
    }
    state.status = 'cancelled';
    state.finishedAt = new Date().toISOString();
    state.error = 'Registration was cancelled before completion.';
    state.updatedAt = new Date().toISOString();
    try {
      state.child?.kill('SIGTERM');
    } catch {
      // Process may already be gone.
    }
    this.clearActive(state);
    return this.publicState(state);
  }

  shutdown() {
    for (const state of this.registrations.values()) {
      if (ACTIVE_STATUSES.has(state.status)) {
        try {
          state.child?.kill('SIGTERM');
        } catch {
          // Best effort.
        }
      }
    }
  }
}
