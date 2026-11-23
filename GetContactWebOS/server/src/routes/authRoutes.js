import { Router } from 'express';

export function authRoutes({ controller, limits }) {
  const router = Router();
  router.get('/status', controller.status);
  router.post('/login', limits.login, controller.login);
  router.post('/logout', controller.logout);
  return router;
}
