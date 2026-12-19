import type { RequestHandler } from 'express';
import {
  aiExpenseResponseSchema,
  aiMotivationResponseSchema,
  aiRoastResponseSchema,
  documentUploadResponseSchema,
  purchaseAdviceResponseSchema,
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
import { synthesizeRoastVoice } from '../services/ai/voice.js';
import { asyncHandler } from '../utils/http.js';

export interface AiController {
  analyzeExpense: RequestHandler;
  roastExpense: RequestHandler;
  motivation: RequestHandler;
  purchaseAdvice: RequestHandler;
  roastVoice: RequestHandler;
  uploadDocument: RequestHandler;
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
  };
}
