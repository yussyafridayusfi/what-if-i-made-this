import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeCsvValue, resultsToCsv } from '../utils/csv.js';
import { batchOptionsSchema } from '../validators/schemas.js';

export function createBatchController({ batch }) {
  return {
    preview: asyncHandler(async (req, res) => {
      if (!req.file?.buffer) {
        throw ApiError.badRequest('FILE_REQUIRED', 'Choose a CSV file to preview.');
      }
      const preview = batch.preview(req.file.buffer);
      res.ok({ ...preview, filename: req.file.originalname || 'upload.csv' });
    }),

    start: asyncHandler(async (req, res) => {
      if (!req.file?.buffer) {
        throw ApiError.badRequest('FILE_REQUIRED', 'Choose a CSV file to process.');
      }
      const input = batchOptionsSchema.parse(req.body || {});
      if (!input.confirmed) {
        throw ApiError.badRequest(
          'CONFIRMATION_REQUIRED',
          'Confirm that you are authorized to look up these numbers before processing the batch.',
        );
      }
      const job = batch.start({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        type: input.type,
        delayMs: input.delayMs,
        account: input.account,
      });
      res.ok(job, 202);
    }),

    get: asyncHandler(async (req, res) => {
      const job = batch.get(req.params.jobId);
      res.ok(job);
    }),

    cancel: asyncHandler(async (req, res) => {
      const job = batch.cancel(req.params.jobId);
      res.ok(job);
    }),

    results: asyncHandler(async (req, res) => {
      const job = batch.exportCsv(req.params.jobId);
      const format = req.query.format === 'csv' ? 'csv' : 'json';
      if (format === 'csv') {
        const rows = job.rows.map((row) => ({
          phone: row.phone,
          status: row.status,
          displayName: row.displayName,
          tagCount: row.tagCount,
          tags: (row.tags || []).map((tag) => tag.tag),
          error: row.error,
        }));
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="gtc-batch-${job.id}.csv"`);
        res.send(resultsToCsv(rows));
        return;
      }
      res.ok({ job });
    }),

    downloadCsv: asyncHandler(async (req, res) => {
      const job = batch.exportCsv(req.params.jobId);
      const rows = job.rows.map((row) => ({
        phone: row.phone,
        status: row.status,
        displayName: row.displayName,
        tagCount: row.tagCount,
        tags: (row.tags || []).map((tag) => tag.tag),
        error: row.error,
      }));
      const csv = resultsToCsv(rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="gtc-batch-${job.id}.csv"`);
      res.send(csv);
    }),
  };
}

export { escapeCsvValue };
