import { asyncHandler } from '../utils/asyncHandler.js';
import { quotaQuerySchema } from '../validators/schemas.js';

export function createQuotaController({ quota }) {
  return {
    get: asyncHandler(async (req, res) => {
      const query = quotaQuerySchema.parse(req.query);
      const data = await quota.get({ account: query.account, force: query.force });
      res.ok(data);
    }),
  };
}
