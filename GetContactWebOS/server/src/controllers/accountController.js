import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizePhone } from '../utils/phone.js';
import { accountCreateSchema, accountIdSchema } from '../validators/schemas.js';

export function createAccountController({ accounts, history }) {
  return {
    list: asyncHandler(async (_req, res) => {
      const data = await accounts.list();
      res.ok(data);
    }),

    create: asyncHandler(async (req, res) => {
      const input = accountCreateSchema.parse(req.body);
      let phone = '';
      if (input.phone) {
        phone = normalizePhone(input.phone, 'ID');
      }
      const account = await accounts.add({
        name: input.name,
        token: input.token,
        finalKey: input.finalKey,
        deviceId: input.deviceId || undefined,
        description: input.description || '',
        phone,
        overwrite: input.overwrite === true,
      });
      res.ok({ account }, 201);
    }),

    activate: asyncHandler(async (req, res) => {
      const { id } = accountIdSchema.parse(req.params);
      const data = await accounts.activate(id);
      res.ok({ active: data.active });
    }),

    remove: asyncHandler(async (req, res) => {
      const { id } = accountIdSchema.parse(req.params);
      const data = await accounts.remove(id);
      // Deleting an account is a credential-store operation, not a history
      // rewrite. Existing local results remain until the user deletes them.
      void history;
      res.ok(data);
    }),
  };
}
