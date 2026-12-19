import { Router } from 'express';
import type { DashboardController } from '../controllers/dashboardController.js';

export function createDashboardRouter(controller: DashboardController): Router {
  const router = Router();
  router.get('/summary', controller.summary);
  return router;
}
