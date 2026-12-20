import express, { Router } from 'express';
import {
  aiExpenseRequestSchema,
  aiMotivationRequestSchema,
  aiRoastRequestSchema,
  documentUploadRequestSchema,
  purchaseAdviceRequestSchema,
  roastVoiceRequestSchema,
  financialCoachRequestSchema,
  statementConfirmSchema,
  statementUploadRequestSchema,
  statementInsightsRequestSchema,
} from '@pocket-roast/shared';
import type { AiController } from '../controllers/aiController.js';
import { validateBody } from '../middleware/validate.js';

export function createAiRouter(controller: AiController): Router {
  const router = Router();
  router.post('/expense', validateBody(aiExpenseRequestSchema), controller.analyzeExpense);
  router.post('/roast', validateBody(aiRoastRequestSchema), controller.roastExpense);
  router.post('/motivation', validateBody(aiMotivationRequestSchema), controller.motivation);
  router.post('/purchase-advice', validateBody(purchaseAdviceRequestSchema), controller.purchaseAdvice);
  router.post('/roast-voice', validateBody(roastVoiceRequestSchema), controller.roastVoice);
  router.post('/upload-document', express.json({ limit: Number.MAX_SAFE_INTEGER }), validateBody(documentUploadRequestSchema), controller.uploadDocument);
  router.post('/financial-coach', validateBody(financialCoachRequestSchema), controller.financialCoach);
  router.post('/statement/upload', express.json({ limit: Number.MAX_SAFE_INTEGER }), validateBody(statementUploadRequestSchema), controller.statementUpload);
  router.post('/statement/insights', validateBody(statementInsightsRequestSchema), controller.statementInsights);
  router.post('/statement/confirm', validateBody(statementConfirmSchema), controller.statementConfirm);
  return router;
}
