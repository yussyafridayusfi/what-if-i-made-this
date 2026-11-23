import { spawn } from 'node:child_process';
import { ApiError } from '../utils/ApiError.js';

const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

export class BridgeProcessError extends Error {
  constructor(message, code = 'PYTHON_ERROR') {
    super(message);
    this.name = 'BridgeProcessError';
    this.code = code;
  }
}

export class PythonBridge {
  constructor(config) {
    this.config = config;
    this.activeBatch = null;
  }

  childEnvironment() {
    return {
      ...process.env,
      GTC_CONFIG_DIR: this.config.gtcConfigDir,
      GTC_RESULTS_DIR: this.config.gtcResultsDir,
      PYTHONUNBUFFERED: '1',
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
    };
  }

  run(command, payload = {}, { timeoutMs = this.config.pythonTimeoutMs } = {}) {
    return new Promise((resolve, reject) => {
      const child = spawn(this.config.pythonBin, [this.config.pythonBridge, command], {
        cwd: this.config.pythonCliDir,
        env: this.childEnvironment(),
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let settled = false;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        callback(value);
      };

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGTERM');
      }, timeoutMs);

      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (chunk) => {
        stdout += chunk;
        if (Buffer.byteLength(stdout) > MAX_OUTPUT_BYTES) {
          child.kill('SIGTERM');
          finish(reject, new BridgeProcessError('Python output exceeded the local safety limit.', 'OUTPUT_LIMIT'));
        }
      });
      child.stderr.on('data', (chunk) => {
        stderr += chunk;
        if (Buffer.byteLength(stderr) > MAX_OUTPUT_BYTES) {
          child.kill('SIGTERM');
          finish(reject, new BridgeProcessError('Python error output exceeded the local safety limit.', 'OUTPUT_LIMIT'));
        }
      });

      child.on('error', (error) => {
        finish(
          reject,
          new BridgeProcessError(
            error.code === 'ENOENT'
              ? 'Python was not found. Run "npm run setup:python" and check PYTHON_BIN.'
              : `The Python bridge could not start: ${error.message}`,
            'PYTHON_NOT_FOUND',
          ),
        );
      });

      child.on('close', (code) => {
        if (timedOut) {
          finish(reject, new BridgeProcessError('The Python operation timed out.', 'PYTHON_TIMEOUT'));
          return;
        }
        if (!stdout.trim()) {
          finish(
            reject,
            new BridgeProcessError(
              code === 0
                ? 'The Python bridge returned no output.'
                : 'The Python bridge exited without a result.',
              'EMPTY_OUTPUT',
            ),
          );
          return;
        }

        let parsed;
        try {
          parsed = JSON.parse(stdout.trim());
        } catch {
          finish(reject, new BridgeProcessError('The Python bridge returned malformed output.', 'BAD_OUTPUT'));
          return;
        }
        if (!parsed || parsed.ok !== true) {
          const code = parsed?.error?.code || 'PYTHON_ERROR';
          const message = parsed?.error?.message || 'The Python operation failed.';
          finish(reject, new BridgeProcessError(message, code));
          return;
        }
        finish(resolve, parsed.data);
      });

      child.stdin.on('error', () => {
        // The child may exit before consuming stdin. The close handler reports the real error.
      });
      child.stdin.end(JSON.stringify(payload));
    });
  }

  async status() {
    return this.run('status', {}, { timeoutMs: 15000 });
  }

  async accounts() {
    return this.run('accounts');
  }

  async addAccount(payload) {
    return this.run('account-add', payload);
  }

  async useAccount(name) {
    return this.run('account-use', { name });
  }

  async removeAccount(name) {
    return this.run('account-remove', { name });
  }

  async lookup({ phone, type, account }) {
    return this.run('lookup', { phone, type, account });
  }

  async quota({ account } = {}) {
    return this.run('quota', { account });
  }

  async captchaStart({ account } = {}) {
    return this.run('captcha-start', { account });
  }

  async captchaVerify({ account, answer, captchaId } = {}) {
    return this.run('captcha-verify', { account, answer, captchaId });
  }

  streamBatch({ phones, delay, type, account }, handlers = {}) {
    const child = spawn(this.config.pythonBin, [this.config.pythonBridge, 'batch'], {
      cwd: this.config.pythonCliDir,
      env: this.childEnvironment(),
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let buffer = '';
    let stderr = '';
    let done = false;
    let cancelled = false;
    let settled = false;

    const promise = new Promise((resolve, reject) => {
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');

      child.stdout.on('data', (chunk) => {
        buffer += chunk;
        if (Buffer.byteLength(buffer) > MAX_OUTPUT_BYTES) {
          child.kill('SIGTERM');
          if (!settled) {
            settled = true;
            reject(new BridgeProcessError('Batch output exceeded the safety limit.', 'OUTPUT_LIMIT'));
          }
          return;
        }
        let newline;
        while ((newline = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (!line) continue;
          let event;
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }
          if (event.type === 'done') done = true;
          try {
            handlers.onEvent?.(event);
          } catch {
            // UI callbacks must never break process supervision.
          }
        }
      });

      child.stderr.on('data', (chunk) => {
        stderr += chunk;
        if (stderr.length > 10000) stderr = stderr.slice(-10000);
      });

      child.on('error', (error) => {
        if (settled) return;
        settled = true;
        reject(
          new BridgeProcessError(
            error.code === 'ENOENT'
              ? 'Python was not found. Run "npm run setup:python" and check PYTHON_BIN.'
              : 'The Python batch process could not start.',
            'PYTHON_NOT_FOUND',
          ),
        );
      });

      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        this.activeBatch = null;
        if (done || code === 0) {
          resolve({ cancelled });
          return;
        }
        reject(
          new BridgeProcessError(
            cancelled
              ? 'The batch was cancelled.'
              : 'The Python batch process stopped before finishing.',
            cancelled ? 'CANCELLED' : 'BATCH_FAILED',
          ),
        );
      });

      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify({ phones, delay, type, account }));
    });

    this.activeBatch = {
      child,
      cancel: () => {
        cancelled = true;
        child.kill('SIGTERM');
      },
    };
    return { promise, cancel: this.activeBatch.cancel };
  }

  cancelActiveBatch() {
    if (this.activeBatch) {
      this.activeBatch.cancel();
      return true;
    }
    return false;
  }
}

const QUOTA_PATTERN = /(quota|remaining|limit reached|exhaust)/i;
const CAPTCHA_PATTERN = /(captcha|blocked|temporarily|403)/i;
const AUTH_PATTERN = /(401|unauthorized|expired|invalid token|token.*invalid|session)/i;
const NETWORK_PATTERN = /(connection|network|timeout|timed out|temporarily unavailable|dns|ssl|proxy)/i;

export function bridgeErrorToApiError(error) {
  if (error instanceof ApiError) return error;
  const code = error?.code || 'UPSTREAM_ERROR';
  const message = String(error?.message || 'The operation failed.');

  if (code === 'PYTHON_NOT_FOUND' || code === 'EMPTY_OUTPUT' || code === 'BAD_OUTPUT') {
    return ApiError.unavailable('PYTHON_UNAVAILABLE', 'The Python integration is not available. Check the setup instructions.');
  }
  if (code === 'PYTHON_TIMEOUT' || code === 'OUTPUT_LIMIT') {
    return ApiError.unavailable('UPSTREAM_TIMEOUT', 'The operation took too long and was stopped. Try again or lower the batch size.');
  }
  if (code === 'INVALID_PHONE' || code === 'INVALID_COUNTRY') {
    return ApiError.badRequest(code, message);
  }
  if (code === 'INVALID_CAPTCHA') {
    return ApiError.badRequest(code, message);
  }
  if (code === 'ACCOUNT_EXISTS') {
    return ApiError.conflict(code, message);
  }
  if (code === 'ACCOUNT_NOT_FOUND') {
    return ApiError.notFound(message);
  }
  if (code === 'NO_CAPTCHA') {
    return ApiError.conflict(code, message);
  }
  if (code === 'INVALID_ACCOUNT' || code === 'INVALID_TOKEN' || code === 'INVALID_FINAL_KEY' || code === 'INVALID_DEVICE_ID' || code === 'INVALID_DESCRIPTION') {
    return ApiError.badRequest(code, message);
  }
  if (/no active credential/i.test(message)) {
    return ApiError.conflict('NO_ACTIVE_ACCOUNT', 'No active account is configured. Add or select an account first.');
  }
  if (code === 'BROKEN_CREDENTIAL') {
    return ApiError.conflict('BROKEN_CREDENTIAL', 'The selected credential is incomplete. Remove and re-add it.');
  }
  if (code === 'CREDENTIAL_STORE_ERROR') {
    return ApiError.unavailable('CREDENTIAL_STORE_ERROR', message);
  }
  if (QUOTA_PATTERN.test(message)) {
    return new ApiError(429, 'QUOTA_EXHAUSTED', 'The account has no remaining searches for this operation, or the quota was reached.');
  }
  if (CAPTCHA_PATTERN.test(message)) {
    return new ApiError(
      429,
      'CAPTCHA_REQUIRED',
      'The service has temporarily blocked this account, usually after too many requests. Open CAPTCHA & Verification to solve the challenge.',
    );
  }
  if (AUTH_PATTERN.test(message)) {
    return ApiError.conflict(
      'CREDENTIAL_EXPIRED',
      'The account credentials were rejected by the service. Re-register the account or add fresh credentials.',
    );
  }
  if (NETWORK_PATTERN.test(message)) {
    return ApiError.unavailable('UPSTREAM_UNAVAILABLE', 'The upstream service could not be reached. Check your connection and try again.');
  }
  return ApiError.unavailable(
    'UPSTREAM_ERROR',
    'The upstream service returned an error. No automatic retry was attempted.',
  );
}
