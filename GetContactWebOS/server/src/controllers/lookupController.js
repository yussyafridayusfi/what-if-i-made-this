import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizePhone } from '../utils/phone.js';
import { lookupSchema } from '../validators/schemas.js';

export function createLookupController({ lookups }) {
  return {
    profile: asyncHandler(async (req, res) => {
      const input = lookupSchema.parse({ ...req.body, type: 'profile' });
      const phone = normalizePhone(input.phone, input.country);
      const result = await lookups.lookup({
        phone,
        type: 'profile',
        account: input.account,
      });
      res.ok(result);
    }),

    tags: asyncHandler(async (req, res) => {
      const input = lookupSchema.parse({ ...req.body, type: 'tags' });
      const phone = normalizePhone(input.phone, input.country);
      const result = await lookups.lookup({
        phone,
        type: 'tags',
        account: input.account,
      });
      res.ok(result);
    }),
  };
}
