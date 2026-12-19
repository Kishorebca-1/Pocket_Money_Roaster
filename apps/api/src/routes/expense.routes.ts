import { Router } from 'express';
import { z } from 'zod';
import { expenseImportSchema, expenseInputSchema, expenseUpdateSchema } from '@pocket-roast/shared';
import type { ExpenseController } from '../controllers/expenseController.js';
import { validateBody, validateParams } from '../middleware/validate.js';

const idParamsSchema = z.object({ id: z.string().trim().min(1).max(100) });

export function createExpenseRouter(controller: ExpenseController): Router {
  const router = Router();
  router.get('/', controller.list);
  router.post('/', validateBody(expenseInputSchema), controller.create);
  router.post('/import', validateBody(expenseImportSchema), controller.importGuest);
  router.patch('/:id', validateParams(idParamsSchema), validateBody(expenseUpdateSchema), controller.update);
  router.delete('/:id', validateParams(idParamsSchema), controller.remove);
  return router;
}
