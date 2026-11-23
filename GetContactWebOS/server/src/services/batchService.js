import crypto from 'node:crypto';
import path from 'node:path';
import { ApiError } from '../utils/ApiError.js';
import { parsePhoneCsv, publicCsvPreview } from '../utils/csv.js';
import { bridgeErrorToApiError } from './pythonBridge.js';

function safeFileLabel(name) {
  const base = path.basename(String(name || 'upload.csv')).replace(/[\r\n\t]/g, ' ').slice(0, 100);
  return base.replace(/\d{6,}/g, '[number]');
}

function publicRow(row) {
  return {
    rowId: row.rowId,
    rowNumber: row.rowNumber,
    phone: row.phone,
    phoneMasked: row.phoneMasked,
    status: row.status,
    displayName: row.displayName || null,
    tagCount: row.tagCount ?? null,
    tags: row.tags || [],
    error: row.error || null,
  };
}

export class BatchService {
  constructor({ python, history, config }) {
    this.python = python;
    this.history = history;
    this.config = config;
    this.jobs = new Map();
    this.activeJobId = null;
  }

  parse(buffer) {
    return parsePhoneCsv(buffer, {
      maxRows: this.config.batch.maxRows,
      maxBytes: this.config.batch.maxFileBytes,
    });
  }

  preview(buffer) {
    return publicCsvPreview(this.parse(buffer));
  }

  publicJob(job) {
    return {
      id: job.id,
      status: job.status,
      type: job.type,
      account: job.account,
      fileLabel: job.fileLabel,
      totalRows: job.totalRows,
      validRows: job.validRows,
      invalidRows: job.invalidRows,
      processedRows: job.processedRows,
      succeeded: job.succeeded,
      failed: job.failed,
      delayMs: job.delayMs,
      startedAt: job.startedAt,
      finishedAt: job.finishedAt,
      error: job.error,
      historyId: job.historyId,
      cancelRequested: job.cancelRequested,
      rows: job.rows.map(publicRow),
    };
  }

  start({ buffer, filename, type = 'tags', delayMs, account }) {
    if (this.activeJobId) {
      const active = this.jobs.get(this.activeJobId);
      if (active && ['running', 'cancelling'].includes(active.status)) {
        throw ApiError.conflict(
          'BATCH_ACTIVE',
          'Another batch is already running. Wait for it to finish or cancel it before starting a new one.',
        );
      }
      this.activeJobId = null;
    }

    const parsed = this.parse(buffer);
    const valid = parsed.rows.filter((row) => row.valid);
    if (valid.length === 0) {
      throw ApiError.badRequest('NO_VALID_ROWS', 'The CSV does not contain any valid phone numbers.');
    }

    const normalizedDelay = Math.min(
      Math.max(Number(delayMs) || this.config.batch.minDelayMs, this.config.batch.minDelayMs),
      this.config.batch.maxDelayMs,
    );
    const lookupType = type === 'profile' ? 'profile' : 'tags';
    const id = crypto.randomUUID();
    const startedAt = new Date().toISOString();
    const rows = parsed.rows.map((row) => ({
      rowId: row.rowId,
      rowNumber: row.rowNumber,
      phone: row.valid ? row.phone : null,
      phoneMasked: row.masked,
      status: row.valid ? 'pending' : 'error',
      displayName: null,
      tagCount: null,
      tags: [],
      error: row.valid ? null : row.error,
    }));
    const invalidCount = rows.filter((row) => row.status === 'error').length;

    const job = {
      id,
      status: 'running',
      type: lookupType,
      account: account || null,
      fileLabel: safeFileLabel(filename),
      totalRows: parsed.totalRows,
      validRows: parsed.validRows,
      invalidRows: parsed.invalidRows,
      processedRows: invalidCount,
      succeeded: 0,
      failed: invalidCount,
      delayMs: normalizedDelay,
      startedAt,
      finishedAt: null,
      error: null,
      historyId: null,
      cancelRequested: false,
      rows,
    };
    this.jobs.set(id, job);
    this.activeJobId = id;

    const validRows = valid.map((row) => ({ rowId: row.rowId, phone: row.phone }));
    let finalized = false;
    let timeout = null;

    const timeoutMs = Math.min(
      30 * 60 * 1000,
      validRows.length * (normalizedDelay + 35_000) + 120_000,
    );
    timeout = setTimeout(() => {
      if (finalized) return;
      job.error = 'The batch exceeded the local time limit and was stopped.';
      job.cancelRequested = true;
      this.python.cancelActiveBatch();
    }, timeoutMs);
    timeout.unref?.();

    const finalize = async (status, errorMessage = null) => {
      if (finalized) return;
      finalized = true;
      clearTimeout(timeout);
      job.status = status;
      job.finishedAt = new Date().toISOString();
      if (errorMessage) job.error = errorMessage;
      if (status !== 'completed') {
        for (const row of job.rows) {
          if (row.status === 'pending') {
            row.status = status === 'cancelled' ? 'skipped' : 'error';
            row.error =
              status === 'cancelled'
                ? 'Not processed because the batch was cancelled.'
                : job.error || 'Not processed because the batch stopped.';
            job.failed += 1;
            job.processedRows += 1;
          }
        }
      }
      if (status === 'completed' && job.failed > 0) {
        job.historyStatus = 'partial';
      } else if (status === 'completed') {
        job.historyStatus = 'success';
      } else {
        job.historyStatus = status;
      }
      if (this.activeJobId === id) this.activeJobId = null;
      try {
        const saved = await this.history.create({
          type: 'batch',
          status: job.historyStatus,
          startedAt: job.startedAt,
          finishedAt: job.finishedAt,
          account: job.account,
          target: {
            phoneMasked: null,
            fileLabel: job.fileLabel,
            rowCount: job.totalRows,
          },
          summary: {
            succeeded: job.succeeded,
            failed: job.failed,
            processedRows: job.processedRows,
            totalRows: job.totalRows,
            lookupType: job.type,
            delayMs: job.delayMs,
          },
          result: { rows: job.rows, error: job.error },
        });
        job.historyId = saved.id;
      } catch {
        // Local history persistence is best-effort.
      }
      this.prune();
    };

    const stream = this.python.streamBatch(
      {
        phones: validRows,
        delay: normalizedDelay / 1000,
        type: lookupType,
        account,
      },
      {
        onEvent: (event) => {
          if (event.type !== 'row') return;
          const source = validRows[event.index];
          if (!source) return;
          const row = job.rows.find((candidate) => candidate.rowId === source.rowId);
          if (!row || row.status !== 'pending') return;
          if (event.status === 'ok') {
            row.status = 'ok';
            row.phone = event.data?.phone || row.phone;
            row.displayName = event.data?.profile?.displayName || null;
            row.tagCount = event.data?.tagCount ?? event.data?.tags?.length ?? 0;
            row.tags = Array.isArray(event.data?.tags) ? event.data.tags : [];
            row.error = null;
            job.succeeded += 1;
          } else {
            row.status = 'error';
            row.error = event.error || 'Lookup failed.';
            job.failed += 1;
          }
          job.processedRows += 1;
        },
      },
    );

    stream.promise
      .then(() => finalize(job.cancelRequested ? 'cancelled' : 'completed'))
      .catch((error) => {
        if (job.cancelRequested) {
          finalize('cancelled');
          return;
        }
        const apiError = bridgeErrorToApiError(error);
        finalize('failed', apiError.message);
      });

    return this.publicJob(job);
  }

  get(id) {
    const job = this.jobs.get(id);
    if (!job) throw ApiError.notFound('That batch job is no longer available in memory.');
    return this.publicJob(job);
  }

  cancel(id) {
    const job = this.jobs.get(id);
    if (!job) throw ApiError.notFound('That batch job is no longer available.');
    if (!['running', 'cancelling'].includes(job.status)) {
      throw ApiError.conflict('BATCH_NOT_RUNNING', 'This batch is no longer running.');
    }
    if (!job.cancelRequested) {
      job.cancelRequested = true;
      job.status = 'cancelling';
      this.python.cancelActiveBatch();
    }
    return this.publicJob(job);
  }

  exportCsv(id) {
    const job = this.jobs.get(id);
    if (!job) throw ApiError.notFound('That batch job is no longer available.');
    return job;
  }

  prune() {
    if (this.jobs.size <= 20) return;
    const completed = [...this.jobs.values()]
      .filter((job) => !['running', 'cancelling'].includes(job.status))
      .sort((a, b) => String(a.finishedAt).localeCompare(String(b.finishedAt)));
    while (this.jobs.size > 20 && completed.length) {
      const oldest = completed.shift();
      this.jobs.delete(oldest.id);
    }
  }

  shutdown() {
    if (this.activeJobId) {
      const job = this.jobs.get(this.activeJobId);
      if (job) {
        job.cancelRequested = true;
        job.status = 'cancelling';
      }
      this.python.cancelActiveBatch();
    }
  }
}
