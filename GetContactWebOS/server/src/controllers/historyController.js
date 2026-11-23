import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { resultsToCsv } from '../utils/csv.js';
import { historyIdSchema } from '../validators/schemas.js';

export function createHistoryController({ history }) {
  return {
    list: asyncHandler(async (_req, res) => {
      const entries = await history.list();
      res.ok({ entries });
    }),

    get: asyncHandler(async (req, res) => {
      const { id } = historyIdSchema.parse(req.params);
      const entry = await history.get(id);
      res.ok({ entry });
    }),

    remove: asyncHandler(async (req, res) => {
      const { id } = historyIdSchema.parse(req.params);
      await history.delete(id);
      res.ok({ deleted: id });
    }),

    clear: asyncHandler(async (req, res) => {
      if (!['true', '1'].includes(String(req.query.confirm))) {
        throw ApiError.badRequest(
          'CONFIRMATION_REQUIRED',
          'Add ?confirm=true to delete every local result.',
        );
      }
      const count = await history.clear();
      res.ok({ deleted: count });
    }),

    download: asyncHandler(async (req, res) => {
      const { id } = historyIdSchema.parse(req.params);
      const entry = await history.get(id);
      const format = req.query.format === 'csv' ? 'csv' : 'json';
      if (format === 'csv') {
        if (entry.type !== 'batch' || !Array.isArray(entry.result?.rows)) {
          throw ApiError.badRequest('UNSUPPORTED_FORMAT', 'CSV download is available for batch results only.');
        }
        const rows = entry.result.rows.map((row) => ({
          phone: row.phone,
          status: row.status,
          displayName: row.displayName,
          tagCount: row.tagCount,
          tags: (row.tags || []).map((tag) => tag.tag),
          error: row.error,
        }));
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="gtc-result-${entry.id}.csv"`);
        res.send(resultsToCsv(rows));
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="gtc-result-${entry.id}.json"`);
      res.send(JSON.stringify(entry, null, 2));
    }),
  };
}
