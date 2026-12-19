import { Router } from 'express';
import { allowanceInputSchema } from '@pocket-roast/shared';
import type { AllowanceController } from '../controllers/allowanceController.js';
import { validateBody } from '../middleware/validate.js';

export function createAllowanceRouter(controller: AllowanceController): Router {
  const router = Router();
  router.get('/', controller.get);
  router.put('/', validateBody(allowanceInputSchema), controller.put);
  return router;
}
