import { Router } from 'express';

export function registrationRoutes({ controller, limits }) {
  const router = Router();
  router.post('/', limits.registration, controller.start);
  router.get('/active', controller.active);
  router.get('/:id', controller.get);
  router.post('/:id/confirm', controller.confirm);
  router.post('/:id/cancel', controller.cancel);
  return router;
}
