import { Router } from 'express';

export function captchaRoutes({ controller, limits }) {
  const router = Router();
  router.post('/start', limits.captcha, controller.start);
  router.post('/verify', limits.captcha, controller.verify);
  return router;
}
