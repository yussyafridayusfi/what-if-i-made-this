import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import supertest from 'supertest';

import { loadConfig } from '../src/config.js';
import { createApp } from '../src/app.js';
import { bridgeErrorToApiError } from '../src/services/pythonBridge.js';

let workspace;
let config;
let app;
let agent;

/** A deterministic fake mirroring the PythonBridge public surface. No subprocess is used. */
function createFakePython() {
  const calls = [];
  const fake = {
    calls,
    async status() {
      calls.push({ command: 'status' });
      return { pythonVersion: '3.x-test', ready: true, accountCount: 1, credentialsFileExists: true };
    },
    async accounts() {
      calls.push({ command: 'accounts' });
      return {
        accounts: [{ name: 'demo', phoneMasked: '+62****89', active: true }],
        active: 'demo',
      };
    },
    async addAccount(payload) {
      calls.push({ command: 'account-add', payload });
      return { account: { name: payload.name, overwritten: Boolean(payload.overwrite) } };
    },
    async useAccount(name) {
      calls.push({ command: 'account-use', payload: { name } });
      return { active: name };
    },
    async removeAccount(name) {
      calls.push({ command: 'account-remove', payload: { name } });
      return { removed: name };
    },
    async lookup({ phone, type, account }) {
      calls.push({ command: 'lookup', payload: { phone, type, account } });
      if (type === 'tags') {
        return {
          phone,
          type: 'tags',
          tagCount: 2,
          tags: [{ tag: 'Coffee', count: 2 }, { tag: 'Friends', count: 1 }],
          account: account || 'demo',
          hasData: true,
          fetchedAt: new Date().toISOString(),
        };
      }
      return {
        phone,
        type: 'profile',
        profile: { displayName: 'Demo' },
        availableFields: ['displayName'],
        profilePresent: true,
        tags: [{ tag: 'Coffee', count: 2 }],
        account: account || 'demo',
        hasData: true,
        fetchedAt: new Date().toISOString(),
      };
    },
    async quota({ account } = {}) {
      calls.push({ command: 'quota', payload: { account } });
      return {
        account: account || 'demo',
        search: { remaining: 90, limit: 100, used: 10 },
        numberDetail: { remaining: 40, limit: 50, used: 10 },
        renewDate: '2026-01-01',
        fetchedAt: new Date().toISOString(),
      };
    },
    async captchaStart({ account } = {}) {
      calls.push({ command: 'captcha-start', payload: { account } });
      return { image: 'AAAABBBB', account: account || 'demo' };
    },
    async captchaVerify({ account, answer } = {}) {
      calls.push({ command: 'captcha-verify', payload: { account, answer } });
      if (answer === 'ABCD') {
        return { verified: true };
      }
      return { verified: false, image: 'CCCCDDDD', message: 'Try the new image.' };
    },
    streamBatch() {
      throw new Error('streamBatch is not exercised in these tests.');
    },
  };
  return fake;
}

const ACCESS_TOKEN = 'gtc-test-access-token-123456';

beforeAll(async () => {
  workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'gtc-api-'));
  await fs.mkdir(path.join(workspace, 'gtc'), { recursive: true });
  await fs.mkdir(path.join(workspace, 'results'), { recursive: true });
  await fs.mkdir(path.join(workspace, 'history'), { recursive: true });
  config = loadConfig({
    dataDir: path.join(workspace, 'data'),
    gtcConfigDir: path.join(workspace, 'gtc'),
    gtcResultsDir: path.join(workspace, 'results'),
    historyDir: path.join(workspace, 'history'),
    accessToken: ACCESS_TOKEN,
    sessionSecret: 'test-session-secret-that-is-long-enough-123',
    skipEnsureDirs: true,
  });
  app = await createApp({
    config,
    services: { python: createFakePython() },
  });
  agent = supertest.agent(app);
});

afterAll(async () => {
  if (workspace) {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

async function login(withAgent) {
  return withAgent.post('/api/auth/login').send({ token: ACCESS_TOKEN });
}

describe('health', () => {
  it('is publicly reachable without authentication', async () => {
    const response = await agent.get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.meta.requestId).toBeTruthy();
  });
});

describe('authentication', () => {
  it('returns a 401 envelope for unauthenticated protected routes', async () => {
    const response = await agent.get('/api/dashboard');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.meta.requestId).toBeTruthy();
  });

  it('rejects an incorrect access token', async () => {
    const response = await agent.post('/api/auth/login').send({ token: 'definitely-wrong-token' });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed login bodies', async () => {
    const response = await agent.post('/api/auth/login').send({ token: '' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with the configured token and keeps the session', async () => {
    const loginResponse = await login(agent);
    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.data.authenticated).toBe(true);
    expect(loginResponse.headers['set-cookie']).toBeTruthy();

    const statusResponse = await agent.get('/api/auth/status');
    expect(statusResponse.body.data.authenticated).toBe(true);

    const logoutResponse = await agent.post('/api/auth/logout');
    expect(logoutResponse.body.data.authenticated).toBe(false);
    const afterLogout = await agent.get('/api/dashboard');
    expect(afterLogout.status).toBe(401);
  });
});

describe('authenticated lookup flow', () => {
  it('runs a profile lookup and stores a masked summary in history', async () => {
    await login(agent);
    const response = await agent.post('/api/lookup/profile').send({ phone: '+628123456789', type: 'profile' });
    expect(response.status).toBe(200);
    expect(response.body.data.profile.displayName).toBe('Demo');
    expect(response.body.data.historyId).toMatch(/^[a-f0-9-]{36}$/);

    const history = await agent.get('/api/history');
    const entry = history.body.data.entries.find((item) => item.id === response.body.data.historyId);
    expect(entry.target.phoneMasked).toBe('+628****89');
    expect(entry.target.phone).toBeUndefined();
  });

  it('validates the phone before calling the bridge', async () => {
    const response = await agent.post('/api/lookup/profile').send({ phone: 'not a phone' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_PHONE');
  });

  it('records lookup failures in history without storing the phone number', async () => {
    // Exercise the failure path directly through LookupService with a
    // bridge that fails, so no live service is needed.
    const { LookupService } = await import('../src/services/lookupService.js');
    const { HistoryStore } = await import('../src/services/historyStore.js');
    const failingConfig = loadConfig({
      dataDir: path.join(workspace, 'fail-data'),
      gtcConfigDir: path.join(workspace, 'fail-gtc'),
      gtcResultsDir: path.join(workspace, 'fail-results'),
      historyDir: path.join(workspace, 'fail-history'),
      accessToken: ACCESS_TOKEN,
      sessionSecret: 'test-session-secret-that-is-long-enough-123',
      skipEnsureDirs: true,
    });
    const history = new HistoryStore(failingConfig);
    await history.init();
    const failingLookup = new LookupService({
      python: {
        async lookup() {
          const error = new Error('HTTP 403: CAPTCHA required for this account');
          error.code = 'PYTHON_ERROR';
          throw error;
        },
      },
      history,
      quotaService: null,
    });

    await expect(failingLookup.lookup({ phone: '+628155555555', type: 'profile', account: 'demo' })).rejects.toMatchObject({
      code: 'CAPTCHA_REQUIRED',
      statusCode: 429,
    });

    const entries = await history.list();
    const failedEntry = entries.find((entry) => entry.status === 'error');
    expect(failedEntry).toBeTruthy();
    expect(JSON.stringify(failedEntry)).not.toContain('+628155555555');
  });

  it('maps quota and credential errors to stable client codes', () => {
    const quota = bridgeErrorToApiError(new Error('limit reached for today'));
    expect(quota.code).toBe('QUOTA_EXHAUSTED');
    const expired = bridgeErrorToApiError(new Error('401 unauthorized from service'));
    expect(expired.code).toBe('CREDENTIAL_EXPIRED');
    const unavailable = bridgeErrorToApiError(Object.assign(new Error('boom'), { code: 'PYTHON_NOT_FOUND' }));
    expect(unavailable.code).toBe('PYTHON_UNAVAILABLE');
  });
});

describe('accounts and quota', () => {
  it('never returns token or finalKey material for the account store', async () => {
    await login(agent);
    const response = await agent.get('/api/accounts');
    expect(response.status).toBe(200);
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toMatch(/finalKey/i);
    expect(response.body.data.accounts[0].phoneMasked).toBe('+62****89');
  });

  it('returns quota for the active account', async () => {
    const response = await agent.get('/api/quota');
    expect(response.status).toBe(200);
    expect(response.body.data.search.limit).toBe(100);
    expect(response.body.data.numberDetail.remaining).toBe(40);
  });
});

describe('CAPTCHA', () => {
  it('starts a challenge and accepts a correct answer', async () => {
    const started = await agent.post('/api/captcha/start').send({});
    expect(started.status).toBe(200);
    const { captchaId } = started.body.data;
    const verified = await agent.post('/api/captcha/verify').send({ captchaId, answer: 'ABCD' });
    expect(verified.body.data.verified).toBe(true);
  });

  it('requires a UUID captcha identifier', async () => {
    const response = await agent.post('/api/captcha/verify').send({ captchaId: 'nope', answer: 'ABCD' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('reports an incorrect answer without exhausting anything', async () => {
    const started = await agent.post('/api/captcha/start').send({});
    const verified = await agent.post('/api/captcha/verify').send({
      captchaId: started.body.data.captchaId,
      answer: 'WRONG',
    });
    expect(verified.body.data.verified).toBe(false);
    expect(verified.body.data.attemptsRemaining).toBe(4);
  });
});

describe('batch validation', () => {
  it('rejects a batch start without explicit confirmation', async () => {
    const response = await agent
      .post('/api/batch')
      .field('type', 'tags')
      .field('delayMs', '2000')
      .field('confirmed', 'false')
      .attach('file', Buffer.from('phone\n08123456789\n'), 'numbers.csv');
    expect(response.status).toBe(400);
  });

  it('rejects non-CSV uploads', async () => {
    const response = await agent
      .post('/api/batch/preview')
      .attach('file', Buffer.from('text'), 'numbers.txt');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_FILE_TYPE');
  });
});

describe('settings', () => {
  it('reports public safety settings without secrets', async () => {
    await login(agent);
    const response = await agent.get('/api/settings');
    expect(response.status).toBe(200);
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain(ACCESS_TOKEN);
    expect(response.body.data.batch.maxRows).toBeGreaterThan(0);
  });
});
