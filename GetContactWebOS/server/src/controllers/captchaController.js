import { asyncHandler } from '../utils/asyncHandler.js';
import { captchaStartSchema, captchaVerifySchema } from '../validators/schemas.js';

export function createCaptchaController({ captcha }) {
  return {
    start: asyncHandler(async (req, res) => {
      const input = captchaStartSchema.parse(req.body || {});
      const data = await captcha.start({ account: input.account });
      res.ok(data);
    }),

    verify: asyncHandler(async (req, res) => {
      const input = captchaVerifySchema.parse(req.body || {});
      const data = await captcha.verify(input);
      res.ok(data);
    }),
  };
}
