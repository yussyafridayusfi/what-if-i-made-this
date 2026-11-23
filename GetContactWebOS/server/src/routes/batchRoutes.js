import { Router } from 'express';

export function batchRoutes({ controller, upload, limits }) {
  const router = Router();
  router.post('/preview', limits.operations, upload.single('file'), controller.preview);
  router.post('/', limits.operations, upload.single('file'), controller.start);
  router.get('/:jobId', controller.get);
  router.get('/:jobId/results', controller.results);
  router.get('/:jobId/export.csv', controller.downloadCsv);
  router.post('/:jobId/cancel', controller.cancel);
  return router;
}
