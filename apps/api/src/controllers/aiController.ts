import type { RequestHandler } from 'express';
import {
  aiExpenseResponseSchema,
  aiMotivationResponseSchema,
  aiRoastResponseSchema,
  documentUploadResponseSchema,
  purchaseAdviceResponseSchema,
  financialCoachRequestSchema,
  financialCoachResponseSchema,
  statementConfirmSchema,
  statementUploadRequestSchema,
  statementUploadResponseSchema,
  statementInsightsRequestSchema,
  statementInsightsResponseSchema,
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
import { analyzeStatementInsights } from '../services/ai/grokCoach.js';
import { analyzeStatement } from '../services/ai/statementAnalyzer.js';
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
  statementUpload: RequestHandler;
  statementConfirm: RequestHandler;
  statementInsights: RequestHandler;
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
      const { data: gmailRows, error: gmailError } = await (await import('@supabase/supabase-js')).createClient(config!.supabaseUrl!, config!.supabasePublishableKey!, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${req.accessToken}` } } }).from('gmail_transactions').select('amount,transaction_date,transaction_type').eq('user_id', req.user.id).order('transaction_date', { ascending: false }).limit(250);
      if (gmailError) throw gmailError;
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
        history: expenses.slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-60).map(({ date, amount, category }) => ({ date, amount, category })),
        gmail: (gmailRows ?? []).filter((row) => row.transaction_type === 'expense' || row.transaction_type === 'income' || row.transaction_type === 'refund').map((row) => ({ date: row.transaction_date, amount: Number(row.amount), type: row.transaction_type })),
        categories: [...categoryTotals.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total).slice(0, 4),
      };
      const response = await coachWithGrok(input, snapshot, config?.grokApiKey ?? null, config?.grokModel ?? 'grok-3-mini');
      res.status(200).json(financialCoachResponseSchema.parse(response));
    }),

    statementUpload: asyncHandler(async (req, res) => {
      const input = statementUploadRequestSchema.parse(req.body);
      const response = await analyzeStatement(input, config!);
      res.status(200).json(statementUploadResponseSchema.parse(response));
    }),

    statementInsights: asyncHandler(async (req, res) => {
      const input = statementInsightsRequestSchema.parse(req.body);
      const response = await analyzeStatementInsights(input, config?.grokApiKey ?? null, config?.grokModel ?? 'grok-3-mini');
      res.status(200).json(statementInsightsResponseSchema.parse(response));
    }),

    statementConfirm: asyncHandler(async (req, res) => {
      if (!req.user || !req.store) { res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to save reviewed statement items.' } }); return; }
      const item = statementConfirmSchema.parse(req.body);
      if (item.direction === 'debit') {
        const expense = await req.store.expenses.create(req.user.id, item, 'import');
        res.status(200).json({ saved: true, kind: 'expense', expense });
      } else {
        const current = await req.store.allowances.get(req.user.id);
        const allowance = await req.store.allowances.upsert(req.user.id, { amount: Math.round(((current?.amount ?? 0) + item.amount) * 100) / 100, periodType: current?.periodType ?? 'monthly', startDate: current?.startDate ?? null, endDate: current?.endDate ?? null });
        res.status(200).json({ saved: true, kind: 'income', allowance });
      }
    }),
  };
}
