import { Router } from 'express';

export function historyRoutes({ controller }) {
  const router = Router();
  router.get('/', controller.list);
  router.delete('/', controller.clear);
  router.get('/:id/download', controller.download);
  router.get('/:id', controller.get);
  router.delete('/:id', controller.remove);
  return router;
}
