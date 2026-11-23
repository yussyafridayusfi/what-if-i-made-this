import { Router } from 'express';

export function accountRoutes({ controller }) {
  const router = Router();
  router.get('/', controller.list);
  router.post('/', controller.create);
  router.post('/:id/activate', controller.activate);
  router.delete('/:id', controller.remove);
  return router;
}
