import type { RequestHandler } from 'express';
import { dashboardSummarySchema } from '@pocket-roast/shared';
import { getDashboardSummary } from '../services/allowances/allowanceService.js';
import { asyncHandler } from '../utils/http.js';

export interface DashboardController {
  summary: RequestHandler;
}

export function createDashboardController(): DashboardController {
  return {
    summary: asyncHandler(async (req, res) => {
      const summary = await getDashboardSummary(req.store!, req.user!.id, new Date());
      res.status(200).json(dashboardSummarySchema.parse(summary));
    }),
  };
}
