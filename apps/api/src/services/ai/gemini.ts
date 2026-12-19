import { GoogleGenAI } from '@google/genai';
import {
  aiExpenseAnalysisSchema,
  detectLanguage,
  todayInIST,
  type AiExpenseAnalysis,
  type AiExpenseRequestParsed,
  type AiRoastRequestParsed,
  type DetectedLanguage,
  type DetectedScript,
} from '@pocket-roast/shared';
import { UpstreamError, errorMessage } from '../../utils/errors.js';
import { GEMINI_EXPENSE_SCHEMA, GEMINI_ROAST_SCHEMA, buildExpensePrompt, buildRoastPrompt } from './prompt.js';
import type { AiProvider, RoastResult } from './types.js';

const REQUEST_TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 2;

function expectedLanguage(input: { message?: string; description?: string; language: AiExpenseRequestParsed['language'] }): {
  language: DetectedLanguage;
  script: DetectedScript;
} {
  return detectLanguage(input.message ?? input.description ?? '', input.language);
}

function parseJsonObject(text: string | undefined): unknown {
  if (!text) throw new Error('Empty response from Gemini');
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();
  return JSON.parse(cleaned);
}

function isRetryable(error: unknown): boolean {
  const message = errorMessage(error).toLowerCase();
  return /429|500|502|503|504|timeout|timed out|overloaded|unavailable|network|fetch failed|empty response|unexpected token|json/i.test(message);
}

/**
 * Gemini implementation using the official @google/genai SDK with structured JSON output.
 * The API key never leaves the server. Model name comes from GEMINI_MODEL.
 */
export function createGeminiAiProvider(options: { apiKey: string; model: string }): AiProvider {
  const client = new GoogleGenAI({
    apiKey: options.apiKey,
    httpOptions: { timeout: REQUEST_TIMEOUT_MS },
  });

  async function generateJson(prompt: string, schema: typeof GEMINI_EXPENSE_SCHEMA): Promise<unknown> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      try {
        const response = await client.models.generateContent({
          model: options.model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: schema,
            temperature: 0.9,
            maxOutputTokens: 1200,
          },
        });
        return parseJsonObject(response.text);
      } catch (error) {
        lastError = error;
        if (attempt >= MAX_ATTEMPTS || !isRetryable(error)) break;
      }
    }
    throw new UpstreamError('AI_UPSTREAM_ERROR', 'The AI service is unavailable right now. Please try again in a moment.', {
      reason: errorMessage(lastError),
    });
  }

  return {
    source: 'gemini',

    async analyzeExpense(input: AiExpenseRequestParsed): Promise<AiExpenseAnalysis> {
      const expected = expectedLanguage(input);
      const prompt = buildExpensePrompt(input, {
        today: todayInIST(),
        detectedLanguage: expected.language,
        detectedScript: expected.script,
      });

      let raw: unknown;
      try {
        raw = await generateJson(prompt, GEMINI_EXPENSE_SCHEMA);
      } catch (error) {
        if (error instanceof UpstreamError) throw error;
        throw new UpstreamError('AI_UPSTREAM_ERROR', 'The AI service is unavailable right now. Please try again in a moment.');
      }

      const parsed = aiExpenseAnalysisSchema.safeParse(raw);
      if (!parsed.success) {
        throw new UpstreamError('AI_INVALID_RESPONSE', 'The AI returned a response we could not understand. Please try again.', {
          issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
        });
      }

      return {
        ...parsed.data,
        detected_language: expected.language,
        detected_script: expected.script,
      };
    },

    async roastExpense(input: AiRoastRequestParsed): Promise<RoastResult> {
      const expected = expectedLanguage(input);
      const prompt = buildRoastPrompt(input, {
        today: todayInIST(),
        detectedLanguage: expected.language,
        detectedScript: expected.script,
      });
      const raw = await generateJson(prompt, GEMINI_ROAST_SCHEMA);
      if (typeof raw !== 'object' || raw === null) {
        throw new UpstreamError('AI_INVALID_RESPONSE', 'The AI returned a response we could not understand. Please try again.');
      }
      const value = raw as Record<string, unknown>;
      const roast = typeof value.roast === 'string' ? value.roast.trim() : '';
      const tip = typeof value.saving_tip === 'string' ? value.saving_tip.trim() : '';
      if (!roast || !tip) {
        throw new UpstreamError('AI_INVALID_RESPONSE', 'The AI returned an incomplete roast. Please try again.');
      }
      return {
        roast,
        saving_tip: tip,
        detected_language: expected.language,
        roast_mode: input.roastMode,
      };
    },
  };
}
