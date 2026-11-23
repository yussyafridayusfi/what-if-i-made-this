import { Router } from 'express';

export function quotaRoutes({ controller }) {
  const router = Router();
  router.get('/', controller.get);
  return router;
}
