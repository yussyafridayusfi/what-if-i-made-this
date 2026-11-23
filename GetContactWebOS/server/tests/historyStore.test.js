import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config.js';
import { HistoryStore } from '../src/services/historyStore.js';

let workspace;
let config;
let store;

beforeAll(async () => {
  workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'gtc-history-'));
  await fs.mkdir(path.join(workspace, 'data'), { recursive: true });
  config = loadConfig({
    dataDir: path.join(workspace, 'data'),
    gtcConfigDir: path.join(workspace, 'gtc'),
    gtcResultsDir: path.join(workspace, 'results'),
    historyDir: path.join(workspace, 'history'),
    accessToken: 'test-access-token-123',
    sessionSecret: 'test-session-secret-at-least-32-characters',
    skipEnsureDirs: false,
  });
  config.maxHistoryEntries = 3; // Small limit so we can verify enforcement
  config.retentionDays = 7;
  store = new HistoryStore(config);
  await store.init();
});

afterAll(async () => {
  if (workspace) {
    await fs.rm(workspace, { recursive: true, force: true });
  }
});

async function create(type, status = 'success', startedAt) {
  return store.create({
    type,
    status,
    startedAt: startedAt || new Date().toISOString(),
    account: 'demo-account',
    target: { phoneMasked: '+62****89', phone: '+628123456789' },
    summary: { displayName: 'Demo' },
    result: { phone: '+628123456789', tags: [] },
  });
}

describe('HistoryStore', () => {
  it('creates entries with random UUID identifiers and returns sanitized summaries', async () => {
    const summary = await create('profile');
    expect(summary.id).toMatch(/^[a-f0-9-]{36}$/);
    expect(summary.target.phone).toBeUndefined();
    expect(summary.target.phoneMasked).toBe('+62****89');
    const full = await store.get(summary.id);
    expect(full.result.phone).toBe('+628123456789');
  });

  it('lists summaries newest first', async () => {
    const oldest = await create('tags', 'success', new Date(Date.now() - 60_000).toISOString());
    const newest = await create('profile', 'success');
    const entries = await store.list();
    const ids = entries.map((entry) => entry.id);
    expect(ids.indexOf(newest.id)).toBeLessThan(ids.indexOf(oldest.id));
  });

  it('deletes a single entry and loses it', async () => {
    const summary = await create('profile');
    await store.delete(summary.id);
    await expect(store.get(summary.id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it('rejects malicious identifiers before touching the filesystem', async () => {
    await expect(store.get('../../%2E%2E')).rejects.toMatchObject({ code: 'INVALID_ID' });
    await expect(store.get('../secret')).rejects.toMatchObject({ code: 'INVALID_ID' });
  });

  it('enforces the configured maximum number of entries', async () => {
    const created = [];
    for (let i = 0; i < 5; i += 1) {
      created.push(await create('profile', 'success', new Date(Date.now() + i * 1000).toISOString()));
    }
    const remaining = await store.list({ limit: Number.MAX_SAFE_INTEGER });
    expect(remaining.map((entry) => entry.id)).toEqual(expect.not.arrayContaining([created[0].id, created[1].id]));
    expect(remaining.length).toBeLessThanOrEqual(3);
  });

  it('clears every entry and reports the number of deletions', async () => {
    const count = await store.clear();
    expect(count).toBeGreaterThan(0);
    expect(await store.list()).toHaveLength(0);
  });

  it('ignores corrupted files instead of failing the whole listing', async () => {
    const bad = path.join(config.historyDir, 'notanid.json');
    await fs.writeFile(bad, '{broken', 'utf8');
    const entries = await store.list();
    expect(entries.every((entry) => /^[a-f0-9-]{36}$/i.test(entry.id))).toBe(true);
    await fs.rm(bad, { force: true });
  });
});
