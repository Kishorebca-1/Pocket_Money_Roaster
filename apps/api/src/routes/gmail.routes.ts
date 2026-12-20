import { Router } from 'express';
import type { RequestHandler } from 'express';
export function createGmailRouter(controller: Record<string, RequestHandler>): Router {
  const router = Router();
  router.get('/transactions', controller.transactions!);
  router.post('/connect', controller.connect!);
  router.get('/callback', controller.callback!);
  router.get('/status', controller.status!);
  router.post('/sync', controller.sync!);
  router.delete('/connection', controller.disconnect!);
  return router;
}
