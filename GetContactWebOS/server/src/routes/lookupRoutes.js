import { Router } from 'express';

export function lookupRoutes({ controller, limits }) {
  const router = Router();
  router.post('/profile', limits.operations, controller.profile);
  router.post('/tags', limits.operations, controller.tags);
  return router;
}
