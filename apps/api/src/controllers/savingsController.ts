import { z } from 'zod';
import type { RequestHandler } from 'express';
import { amountSchema } from '@pocket-roast/shared';
import { asyncHandler } from '../utils/http.js';
import { ValidationError } from '../utils/errors.js';

export const savingsChangeSchema = z.object({ action: z.enum(['deposit', 'withdraw']), amount: amountSchema });
export function createSavingsController(): { balance: RequestHandler; change: RequestHandler } {
  return {
    balance: asyncHandler(async (req, res) => {
      res.json({ balance: await req.store!.savings.getBalance(req.user!.id) });
    }),
    change: asyncHandler(async (req, res) => {
      const { action, amount } = req.body as z.infer<typeof savingsChangeSchema>;
      try {
        const balance = await req.store!.savings.changeBalance(req.user!.id, amount, action);
        res.json({ balance });
      } catch {
        throw new ValidationError('There is not enough saved money for that withdrawal.');
      }
    }),
  };
}
