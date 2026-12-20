import { Router } from 'express';
import type { RequestHandler } from 'express';
export function createSmsRouter(controller: Record<string, RequestHandler>): Router {
  const router = Router();
  router.get('/devices', controller.list!);
  router.post('/devices', controller.register!);
  router.post('/devices/:id/regenerate', controller.regenerate!);
  router.delete('/devices/:id', controller.disconnect!);
  router.get('/transactions', controller.transactions!);
  return router;
}
