import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(serverRoot, '..');

dotenv.config({ path: path.join(projectRoot, '.env') });
dotenv.config({ path: path.join(serverRoot, '.env'), override: false });

function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

function booleanFromEnv(name, fallback = false) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

function asAbsolute(value, fallback) {
  const target = value ? path.resolve(projectRoot, value) : fallback;
  return path.normalize(target);
}

function ensureDirectory(directory, mode = 0o700) {
  fs.mkdirSync(directory, { recursive: true, mode });
  try {
    fs.chmodSync(directory, mode);
  } catch {
    // Windows does not implement POSIX modes. The enclosing user profile still applies.
  }
}

function devValue(envName, bytes, label) {
  const generated = crypto.randomBytes(bytes).toString('hex');
  if (process.env.NODE_ENV !== 'test') {
    console.warn(
      `[security] ${envName} is not set. Generated an ephemeral ${label} for this process. ` +
        'Set it in .env before regular use.',
    );
  }
  return generated;
}

export function loadConfig(overrides = {}) {
  const env = process.env.NODE_ENV || 'development';
  const isProduction = env === 'production';
  const isTest = env === 'test';
  const dataDir = asAbsolute(
    overrides.dataDir || process.env.DATA_DIR,
    path.join(serverRoot, 'data'),
  );
  const gtcConfigDir = asAbsolute(
    overrides.gtcConfigDir || process.env.GTC_CONFIG_DIR,
    path.join(dataDir, 'gtc'),
  );
  const gtcResultsDir = asAbsolute(
    overrides.gtcResultsDir || process.env.GTC_RESULTS_DIR,
    path.join(dataDir, 'ignored-results'),
  );
  const historyDir = asAbsolute(
    overrides.historyDir || process.env.HISTORY_DIR,
    path.join(dataDir, 'history'),
  );

  const accessToken =
    overrides.accessToken ||
    process.env.APP_ACCESS_TOKEN ||
    devValue('APP_ACCESS_TOKEN', 24, 'access token');
  const sessionSecret =
    overrides.sessionSecret ||
    process.env.SESSION_SECRET ||
    devValue('SESSION_SECRET', 32, 'session secret');

  if (isProduction && accessToken.length < 12) {
    throw new Error('APP_ACCESS_TOKEN must be at least 12 characters in production.');
  }
  if (isProduction && sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters in production.');
  }

  const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || `${clientOrigin},http://localhost:4000,http://127.0.0.1:4000`)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const minDelay = Math.max(numberFromEnv('BATCH_MIN_DELAY_MS', 1500), 1500);
  const maxDelay = Math.max(numberFromEnv('BATCH_MAX_DELAY_MS', 30000), minDelay);

  const config = {
    env,
    isProduction,
    isTest,
    port: numberFromEnv('PORT', 4000),
    projectRoot,
    serverRoot,
    clientDist: path.join(projectRoot, 'client', 'dist'),
    accessToken,
    sessionSecret,
    sessionCookieName: 'gtc.sid',
    clientOrigin,
    allowedOrigins,
    trustProxy: booleanFromEnv('TRUST_PROXY', false),
    dataDir,
    gtcConfigDir,
    gtcResultsDir,
    historyDir,
    pythonBin: process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3'),
    pythonCliDir: path.join(projectRoot, 'python-cli'),
    pythonBridge: path.join(projectRoot, 'python-cli', 'bridge.py'),
    pythonGtc: path.join(projectRoot, 'python-cli', 'gtc.py'),
    pythonTimeoutMs: numberFromEnv('PYTHON_TIMEOUT_MS', 120000),
    batch: {
      maxRows: Math.min(numberFromEnv('BATCH_MAX_ROWS', 100), 500),
      maxFileBytes: Math.min(numberFromEnv('BATCH_MAX_FILE_BYTES', 1024 * 1024), 5 * 1024 * 1024),
      minDelayMs: minDelay,
      maxDelayMs: maxDelay,
    },
    captchaMaxAttempts: Math.max(numberFromEnv('CAPTCHA_MAX_ATTEMPTS', 5), 1),
    registrationTimeoutMs: Math.max(numberFromEnv('REGISTRATION_TIMEOUT_MS', 600000), 60000),
    retentionDays: Math.max(numberFromEnv('RESULT_RETENTION_DAYS', 7), 0),
    maxHistoryEntries: Math.max(numberFromEnv('MAX_HISTORY_ENTRIES', 200), 10),
    logLevel: process.env.LOG_LEVEL || 'info',
  };

  if (!overrides.skipEnsureDirs) {
    ensureDirectory(dataDir);
    ensureDirectory(gtcConfigDir);
    ensureDirectory(gtcResultsDir);
    ensureDirectory(historyDir);
  }

  return config;
}

export const config = loadConfig();

export function bootstrapDevelopmentToken(configValue) {
  if (storeHasExplicitAccessToken()) return null;
  const file = path.join(configValue.dataDir, '.dev-access-token');
  try {
    fs.writeFileSync(file, `${configValue.accessToken}\n`, { encoding: 'utf8', mode: 0o600 });
    return { file, token: configValue.accessToken };
  } catch {
    return null;
  }
}

function storeHasExplicitAccessToken() {
  return Boolean(process.env.APP_ACCESS_TOKEN);
}
