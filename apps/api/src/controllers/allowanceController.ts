import type { RequestHandler } from 'express';
import type { AllowanceInput } from '@pocket-roast/shared';
import { getAllowance, setAllowance } from '../services/allowances/allowanceService.js';
import { asyncHandler } from '../utils/http.js';

export interface AllowanceController {
  get: RequestHandler;
  put: RequestHandler;
}

export function createAllowanceController(): AllowanceController {
  return {
    get: asyncHandler(async (req, res) => {
      const allowance = await getAllowance(req.store!, req.user!.id);
      res.status(200).json({ allowance });
    }),
    put: asyncHandler(async (req, res) => {
      const allowance = await setAllowance(req.store!, req.user!.id, req.body as AllowanceInput);
      res.status(200).json({ allowance });
    }),
  };
}
