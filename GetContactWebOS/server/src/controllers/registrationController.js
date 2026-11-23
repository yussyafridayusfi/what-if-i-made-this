import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizePhone } from '../utils/phone.js';
import { registrationStartSchema } from '../validators/schemas.js';

const idSchema = z.object({ id: z.string().uuid('Invalid registration identifier.') });

export function createRegistrationController({ registration }) {
  return {
    start: asyncHandler(async (req, res) => {
      const input = registrationStartSchema.parse(req.body || {});
      const phone = normalizePhone(input.phone, input.country);
      const state = registration.start({ phone, accountName: input.accountName });
      res.ok(state, 202);
    }),

    active: asyncHandler(async (_req, res) => {
      res.ok(registration.active());
    }),

    get: asyncHandler(async (req, res) => {
      const { id } = idSchema.parse(req.params);
      res.ok(registration.get(id));
    }),

    confirm: asyncHandler(async (req, res) => {
      const { id } = idSchema.parse(req.params);
      res.ok(registration.confirm(id));
    }),

    cancel: asyncHandler(async (req, res) => {
      const { id } = idSchema.parse(req.params);
      res.ok(registration.cancel(id));
    }),
  };
}
