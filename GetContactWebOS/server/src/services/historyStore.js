import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../utils/ApiError.js';

const ID_PATTERN = /^[a-f0-9-]{36}$/;

function fileFor(dir, id) {
  if (!ID_PATTERN.test(id)) {
    throw ApiError.badRequest('INVALID_ID', 'Invalid history identifier.');
  }
  return path.join(dir, `${id}.json`);
}

function summaryOf(record) {
  return {
    id: record.id,
    type: record.type,
    status: record.status,
    startedAt: record.startedAt,
    finishedAt: record.finishedAt || null,
    account: record.account || null,
    target: {
      phoneMasked: record.target?.phoneMasked || null,
      fileLabel: record.target?.fileLabel || null,
      rowCount: record.target?.rowCount ?? null,
    },
    summary: record.summary || {},
  };
}

export class HistoryStore {
  constructor(config) {
    this.config = config;
    this.dir = config.historyDir;
  }

  async init() {
    await fs.mkdir(this.dir, { recursive: true, mode: 0o700 });
    await this.cleanup();
  }

  async create(record) {
    const id = crypto.randomUUID();
    const startedAt = record.startedAt || new Date().toISOString();
    const full = {
      id,
      type: record.type,
      status: record.status || 'success',
      startedAt,
      finishedAt: record.finishedAt || new Date().toISOString(),
      account: record.account || null,
      target: record.target || {},
      summary: record.summary || {},
      result: record.result ?? null,
    };
    await this.write(full);
    await this.enforceLimit();
    return summaryOf(full);
  }

  async write(record) {
    const file = fileFor(this.dir, record.id);
    const temp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(temp, JSON.stringify(record), { encoding: 'utf8', mode: 0o600 });
    try {
      await fs.chmod(temp, 0o600);
    } catch {
      // POSIX modes are best-effort on Windows.
    }
    await fs.rename(temp, file);
  }

  async list({ limit = 200 } = {}) {
    let files;
    try {
      files = await fs.readdir(this.dir);
    } catch {
      return [];
    }
    const records = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const id = file.slice(0, -5);
      if (!ID_PATTERN.test(id)) continue;
      try {
        const raw = await fs.readFile(path.join(this.dir, file), 'utf8');
        const record = JSON.parse(raw);
        if (record && record.id === id) records.push(summaryOf(record));
      } catch {
        // Ignore incomplete or corrupted history files rather than failing the whole page.
      }
    }
    records.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
    return records.slice(0, limit);
  }

  async get(id) {
    const file = fileFor(this.dir, id);
    try {
      const raw = await fs.readFile(file, 'utf8');
      return JSON.parse(raw);
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw ApiError.notFound('That history item no longer exists.');
      }
      throw new ApiError(500, 'HISTORY_READ_FAILED', 'The local history item could not be read.');
    }
  }

  async delete(id) {
    const file = fileFor(this.dir, id);
    try {
      await fs.unlink(file);
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw ApiError.notFound('That history item no longer exists.');
      }
      throw new ApiError(500, 'HISTORY_DELETE_FAILED', 'The local history item could not be deleted.');
    }
  }

  async clear() {
    let files;
    try {
      files = await fs.readdir(this.dir);
    } catch {
      return 0;
    }
    let count = 0;
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        await fs.unlink(path.join(this.dir, file));
        count += 1;
      } catch {
        // Continue deleting what can be deleted.
      }
    }
    return count;
  }

  async enforceLimit() {
    const limit = this.config.maxHistoryEntries;
    if (!limit || limit <= 0) return;
    const records = await this.list({ limit: Number.MAX_SAFE_INTEGER });
    for (const record of records.slice(limit)) {
      try {
        await this.delete(record.id);
      } catch {
        // Retention is best-effort.
      }
    }
  }

  async cleanup() {
    const days = this.config.retentionDays;
    if (!days) return;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    let files;
    try {
      files = await fs.readdir(this.dir);
    } catch {
      return;
    }
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const id = file.slice(0, -5);
      if (!ID_PATTERN.test(id)) continue;
      const full = path.join(this.dir, file);
      try {
        const stat = await fs.stat(full);
        if (stat.mtimeMs < cutoff) await fs.unlink(full);
      } catch {
        // Retention is best-effort.
      }
    }
  }
}
