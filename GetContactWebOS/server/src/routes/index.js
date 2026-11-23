import { Router } from 'express';
import { health } from '../controllers/healthController.js';
import { authRoutes } from './authRoutes.js';
import { accountRoutes } from './accountRoutes.js';
import { lookupRoutes } from './lookupRoutes.js';
import { quotaRoutes } from './quotaRoutes.js';
import { captchaRoutes } from './captchaRoutes.js';
import { batchRoutes } from './batchRoutes.js';
import { historyRoutes } from './historyRoutes.js';
import { registrationRoutes } from './registrationRoutes.js';

export function createApiRouter({ controllers, limits, upload, requireAuth }) {
  const router = Router();
  router.get('/health', health);
  router.use('/auth', authRoutes({ controller: controllers.auth, limits }));
  router.use(requireAuth);
  router.use('/accounts', accountRoutes({ controller: controllers.accounts }));
  router.use('/lookup', lookupRoutes({ controller: controllers.lookup, limits }));
  router.use('/quota', quotaRoutes({ controller: controllers.quota }));
  router.use('/captcha', captchaRoutes({ controller: controllers.captcha, limits }));
  router.use('/batch', batchRoutes({ controller: controllers.batch, upload, limits }));
  router.use('/history', historyRoutes({ controller: controllers.history }));
  router.use('/registration', registrationRoutes({ controller: controllers.registration, limits }));
  router.get('/dashboard', controllers.dashboard.get);
  router.get('/settings', controllers.settings.get);
  return router;
}
