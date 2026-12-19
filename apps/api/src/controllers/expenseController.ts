import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import {
  idempotencyKeySchema,
  type ExpenseImportPayload,
  type ExpenseInput,
  type ExpenseUpdateInput,
} from '@pocket-roast/shared';
import { importGuestData } from '../services/allowances/allowanceService.js';
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../services/expenses/expenseService.js';
import { ValidationError } from '../utils/errors.js';
import { asyncHandler, headerValue } from '../utils/http.js';
import type { IdempotencyStore } from '../utils/idempotency.js';

export interface ExpenseController {
  list: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
  importGuest: RequestHandler;
}

export function createExpenseController(idempotency: IdempotencyStore): ExpenseController {
  return {
    list: asyncHandler(async (req, res) => {
      const expenses = await listExpenses(req.store!, req.user!.id);
      res.status(200).json({ expenses });
    }),

    create: asyncHandler(async (req, res) => {
      const userId = req.user!.id;
      const rawKey = headerValue(req, 'idempotency-key');
      let requestKey: string = randomUUID();
      if (rawKey) {
        const parsedKey = idempotencyKeySchema.safeParse(rawKey);
        if (!parsedKey.success) throw new ValidationError('The Idempotency-Key header is invalid.');
        requestKey = parsedKey.data;
      }
      const input = req.body as ExpenseInput;
      const { value: expense, duplicate } = await idempotency.run(`expense:${userId}`, requestKey, () =>
        createExpense(req.store!, userId, input, 'manual'),
      );
      res.status(201).json({ expense, duplicate });
    }),

    update: asyncHandler(async (req, res) => {
      const expense = await updateExpense(req.store!, req.user!.id, req.params.id!, req.body as ExpenseUpdateInput);
      res.status(200).json({ expense });
    }),

    remove: asyncHandler(async (req, res) => {
      await deleteExpense(req.store!, req.user!.id, req.params.id!);
      res.status(200).json({ deleted: true, id: req.params.id });
    }),

    importGuest: asyncHandler(async (req, res) => {
      const payload = req.body as ExpenseImportPayload;
      const result = await importGuestData(req.store!, req.user!.id, payload);
      res.status(201).json({ result });
    }),
  };
}
