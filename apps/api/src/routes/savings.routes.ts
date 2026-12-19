import { Router } from 'express';
import { validateBody } from '../middleware/validate.js';
import { savingsChangeSchema } from '../controllers/savingsController.js';
import { createSavingsController } from '../controllers/savingsController.js';

export function createSavingsRouter(controller = createSavingsController()): Router {
  const router = Router();
  router.get('/', controller.balance);
  router.post('/', validateBody(savingsChangeSchema), controller.change);
  return router;
}
