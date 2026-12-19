import type { RequestHandler } from 'express';
import {
  aiExpenseResponseSchema,
  aiMotivationResponseSchema,
  aiRoastResponseSchema,
  documentUploadResponseSchema,
  purchaseAdviceResponseSchema,
  financialCoachRequestSchema,
  financialCoachResponseSchema,
  type AiExpenseRequestParsed,
  type AiMotivationRequestParsed,
  type AiRoastRequestParsed,
  type DocumentUploadRequest,
  type PurchaseAdviceRequest,
  type RoastVoiceRequest,
} from '@pocket-roast/shared';
import type { AppConfig } from '../config/env.js';
import type { AiService } from '../services/ai/index.js';
import { analyzeUploadedDocument } from '../services/ai/documentAnalyzer.js';
import { evaluatePurchaseAdvice } from '../services/ai/purchaseAdvisor.js';
import { coachWithGrok, type CoachSnapshot } from '../services/ai/grokCoach.js';
import { computeDashboardSummary } from '@pocket-roast/shared';
import { synthesizeRoastVoice } from '../services/ai/voice.js';
import { asyncHandler } from '../utils/http.js';

export interface AiController {
  analyzeExpense: RequestHandler;
  roastExpense: RequestHandler;
  motivation: RequestHandler;
  purchaseAdvice: RequestHandler;
  roastVoice: RequestHandler;
  uploadDocument: RequestHandler;
  financialCoach: RequestHandler;
}

export function createAiController(aiService: AiService, config?: AppConfig): AiController {
  return {
    analyzeExpense: asyncHandler(async (req, res) => {
      const input = req.body as AiExpenseRequestParsed;
      const response = await aiService.analyzeExpense(input, {
        user: req.user ?? null,
        store: req.store ?? null,
      });
      res.status(200).json(aiExpenseResponseSchema.parse(response));
    }),

    roastExpense: asyncHandler(async (req, res) => {
      const input = req.body as AiRoastRequestParsed;
      const response = await aiService.roastExpense(input);
      res.status(200).json(aiRoastResponseSchema.parse(response));
    }),

    motivation: asyncHandler(async (req, res) => {
      const input = req.body as AiMotivationRequestParsed;
      const response = aiService.getMotivation(input);
      res.status(200).json(aiMotivationResponseSchema.parse(response));
    }),

    purchaseAdvice: asyncHandler(async (req, res) => {
      const input = req.body as PurchaseAdviceRequest;
      const response = evaluatePurchaseAdvice(input);
      res.status(200).json(purchaseAdviceResponseSchema.parse(response));
    }),

    roastVoice: asyncHandler(async (req, res) => {
      const input = req.body as RoastVoiceRequest;
      if (!config) {
        res.status(503).json({ error: { code: 'VOICE_NOT_CONFIGURED', message: 'Voice is not configured.' } });
        return;
      }
      const audioBuffer = await synthesizeRoastVoice(input, config);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.status(200).send(audioBuffer);
    }),

    uploadDocument: asyncHandler(async (req, res) => {
      const input = req.body as DocumentUploadRequest;
      if (!config) {
        res.status(503).json({ error: { code: 'AI_NOT_CONFIGURED', message: 'AI is not configured.' } });
        return;
      }
      const response = await analyzeUploadedDocument(input, config, {
        user: req.user ?? null,
        store: req.store ?? null,
      });
      res.status(200).json(documentUploadResponseSchema.parse(response));
    }),

    financialCoach: asyncHandler(async (req, res) => {
      if (!req.user || !req.store) {
        res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to use your financial mentor.' } });
        return;
      }
      const input = financialCoachRequestSchema.parse(req.body);
      const [allowance, expenses] = await Promise.all([req.store.allowances.get(req.user.id), req.store.expenses.list(req.user.id)]);
      const summary = computeDashboardSummary(allowance, expenses);
      const categoryTotals = new Map<string, number>();
      for (const expense of expenses) {
        if (summary.period && expense.date >= summary.period.start && expense.date <= summary.period.end) {
          categoryTotals.set(expense.category, (categoryTotals.get(expense.category) ?? 0) + expense.amount);
        }
      }
      const snapshot: CoachSnapshot = {
        configured: summary.configured, active: summary.active, periodType: allowance?.periodType ?? null,
        budget: summary.totalPocketMoney, spent: summary.totalSpent, remaining: summary.remaining,
        expenses: summary.expenseCountInPeriod,
        categories: [...categoryTotals.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total).slice(0, 4),
      };
      const response = await coachWithGrok(input, snapshot, config?.grokApiKey ?? null, config?.grokModel ?? 'grok-3-mini');
      res.status(200).json(financialCoachResponseSchema.parse(response));
    }),
  };
}
