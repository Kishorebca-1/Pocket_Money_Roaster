import { randomUUID } from 'node:crypto';
import {
  DEFAULT_MENTOR_ID,
  FALLBACK_SAVING_TIP,
  LIMITS,
  MENTOR_MAP,
  MENTORS,
  computeDashboardSummary,
  finalizeExpenseAnalysis,
  type AiExpenseRequestParsed,
  type AiExpenseResponse,
  type AiMotivationRequestParsed,
  type AiMotivationResponse,
  type AiRoastRequestParsed,
  type AiRoastResponse,
  type MentorId,
  type Situation,
} from '@pocket-roast/shared';
import type { AppConfig } from '../../config/env.js';
import type { AuthUser, DataStore } from '../../database/types.js';
import { ServiceUnavailableError, UpstreamError } from '../../utils/errors.js';
import { IdempotencyStore } from '../../utils/idempotency.js';
import { createGeminiAiProvider } from './gemini.js';
import { createMockAiProvider } from './mock.js';
import type { AiProvider } from './types.js';

const DEFAULT_MENTOR_BY_SITUATION: Record<Situation, MentorId> = {
  overspending: 'orin',
  impulsive_purchase: 'sora',
  within_budget: 'kael',
  savings_milestone: 'rin',
  spending_mistake: 'orin',
  maintaining_discipline: 'kael',
  positive_achievement: 'mira',
};

function createUnavailableProvider(): AiProvider {
  const fail = (): never => {
    throw new ServiceUnavailableError(
      'AI_NOT_CONFIGURED',
      'The AI service is not configured on this server. Set GEMINI_API_KEY (or MOCK_AI=true for a clearly-labelled offline demo).',
    );
  };
  return {
    source: 'gemini',
    async analyzeExpense() {
      return fail();
    },
    async roastExpense() {
      return fail();
    },
  };
}

export function createAiProvider(config: AppConfig): AiProvider {
  if (config.mockAi) return createMockAiProvider();
  if (config.geminiApiKey) return createGeminiAiProvider({ apiKey: config.geminiApiKey, model: config.geminiModel });
  return createUnavailableProvider();
}

export interface AiService {
  readonly source: 'gemini' | 'mock';
  analyzeExpense(input: AiExpenseRequestParsed, context: { user: AuthUser | null; store: DataStore | null }): Promise<AiExpenseResponse>;
  roastExpense(input: AiRoastRequestParsed): Promise<AiRoastResponse>;
  getMotivation(input: AiMotivationRequestParsed): AiMotivationResponse;
}

export function createAiService(provider: AiProvider, idempotency: IdempotencyStore): AiService {
  return {
    source: provider.source,

    async analyzeExpense(input, { user, store }): Promise<AiExpenseResponse> {
      const scope = user ? `ai-expense:${user.id}` : 'ai-expense:guest';
      const key = input.idempotencyKey ?? randomUUID();

      const { value, duplicate } = await idempotency.run<AiExpenseResponse>(scope, key, async () => {
        let budgetContext = input.budgetContext;
        if (!budgetContext && user && store) {
          const [allowance, expenses] = await Promise.all([
            store.allowances.get(user.id),
            store.expenses.list(user.id),
          ]);
          if (allowance) {
            const summary = computeDashboardSummary(allowance, expenses);
            budgetContext = {
              allowanceAmount: summary.totalPocketMoney,
              totalSpent: summary.totalSpent,
              remaining: summary.remaining,
              periodType: allowance.periodType,
            };
          }
        }

        const raw = await provider.analyzeExpense(budgetContext ? { ...input, budgetContext } : input);
        const { analysis, shouldSave } = finalizeExpenseAnalysis(raw);

        let expense = null;
        let saved = false;

        if (shouldSave && analysis.intent === 'expense' && analysis.amount !== null && analysis.description && analysis.category && analysis.expense_date) {
          if (user && store) {
            expense = await store.expenses.create(
              user.id,
              {
                amount: analysis.amount,
                description: analysis.description,
                category: analysis.category,
                date: analysis.expense_date,
              },
              'chat',
            );
            saved = true;
          }
        } else if (analysis.intent === 'bonus' && analysis.amount !== null && user && store) {
          const existingAllowance = await store.allowances.get(user.id);
          if (existingAllowance) {
            await store.allowances.upsert(user.id, {
              amount: Math.round((existingAllowance.amount + analysis.amount) * 100) / 100,
              periodType: existingAllowance.periodType,
              startDate: existingAllowance.startDate,
              endDate: existingAllowance.endDate,
            });
          } else {
            await store.allowances.upsert(user.id, {
              amount: analysis.amount,
              periodType: 'monthly',
              startDate: null,
              endDate: null,
            });
          }
          saved = true;
        }

        return { analysis, saved, expense, source: provider.source };
      });

      return duplicate ? { ...value, duplicate: true } : value;
    },

    async roastExpense(input): Promise<AiRoastResponse> {
      const result = await provider.roastExpense(input);
      const roast = result.roast.trim();
      const savingTip = result.saving_tip.trim();
      if (!roast) throw new UpstreamError('AI_INVALID_RESPONSE', 'The AI returned an empty roast. Please try again.');
      return {
        roast,
        saving_tip: savingTip || FALLBACK_SAVING_TIP,
        detected_language: result.detected_language,
        roast_mode: input.roastMode,
        source: provider.source,
      };
    },

    getMotivation(input): AiMotivationResponse {
      const mentorId = input.mentorId ?? DEFAULT_MENTOR_BY_SITUATION[input.situation] ?? DEFAULT_MENTOR_ID;
      const mentor = MENTOR_MAP[mentorId] ?? MENTORS[0]!;
      return {
        mentorId: mentor.id,
        mentorName: mentor.name,
        archetype: mentor.archetype,
        situation: input.situation,
        dialogue: mentor.dialogues[input.situation],
        source: 'curated',
      };
    },
  };
}

export { DEFAULT_MENTOR_BY_SITUATION, LIMITS };
export type { AiProvider };
