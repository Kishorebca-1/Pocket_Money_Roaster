import { z } from 'zod';
import {
  AI_LANGUAGES,
  ALLOWANCE_PERIOD_TYPES,
  CATEGORIES,
  FALLBACK_SAVING_TIP,
  GUEST_STORAGE_VERSION,
  INTENTS,
  LIMITS,
  MENTOR_IDS,
  ROAST_MODES,
  SITUATIONS,
} from '../constants/index.js';
import { getScriptInstruction } from '../utils/language.js';
import { isValidIsoDate, roundCurrency, todayInIST } from '../utils/dates.js';
import type { AiExpenseAnalysis, AiExpenseResponse, ExpenseInput, GuestData } from '../types/index.js';

export const isoDateSchema = z
  .string()
  .refine((value) => isValidIsoDate(value), { message: 'Date must be a valid YYYY-MM-DD date' });

export const categorySchema = z.enum(CATEGORIES);

export const amountSchema = z
  .number({ invalid_type_error: 'Amount must be a number' })
  .finite('Amount must be a finite number')
  .positive('Amount must be greater than zero')
  .max(LIMITS.maxAmount, 'Amount is unrealistically large (max ₹1,00,00,000)')
  .transform((value) => roundCurrency(value));

export const descriptionSchema = z
  .string()
  .trim()
  .min(1, 'Description is required')
  .max(LIMITS.maxDescriptionLength, `Description must be at most ${LIMITS.maxDescriptionLength} characters`);

export const expenseInputSchema = z.object({
  amount: amountSchema,
  description: descriptionSchema,
  category: categorySchema,
  date: isoDateSchema,
});

export const expenseUpdateSchema = z
  .object({
    amount: amountSchema.optional(),
    description: descriptionSchema.optional(),
    category: categorySchema.optional(),
    date: isoDateSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'At least one field must be provided' });

export const expenseSourceSchema = z.enum(['chat', 'manual', 'import']);

export const expenseSchema = z.object({
  id: z.string().min(1),
  userId: z.string().nullable(),
  amount: z.number().nonnegative(),
  description: z.string(),
  category: categorySchema,
  date: isoDateSchema,
  source: expenseSourceSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const allowancePeriodTypeSchema = z.enum(ALLOWANCE_PERIOD_TYPES);

export const allowanceInputSchema = z
  .object({
    amount: amountSchema,
    periodType: allowancePeriodTypeSchema,
    startDate: isoDateSchema.nullish(),
    endDate: isoDateSchema.nullish(),
  })
  .superRefine((value, ctx) => {
    if (value.periodType === 'custom') {
      if (!value.startDate) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['startDate'], message: 'Start date is required for a custom range' });
      }
      if (!value.endDate) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'End date is required for a custom range' });
      }
      if (value.startDate && value.endDate && value.startDate > value.endDate) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: 'End date must be on or after the start date' });
      }
    } else if (value.startDate || value.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['periodType'],
        message: 'Start and end dates are only allowed for custom ranges',
      });
    }
  })
  .transform((value) => ({
    amount: value.amount,
    periodType: value.periodType,
    startDate: value.periodType === 'custom' ? (value.startDate ?? null) : null,
    endDate: value.periodType === 'custom' ? (value.endDate ?? null) : null,
  }));

export const allowanceSchema = z.object({
  id: z.string().min(1),
  userId: z.string().nullable(),
  amount: z.number().nonnegative(),
  periodType: allowancePeriodTypeSchema,
  startDate: isoDateSchema.nullable(),
  endDate: isoDateSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const aiLanguageSchema = z.enum(AI_LANGUAGES);
export const roastModeSchema = z.enum(ROAST_MODES);
export const intentSchema = z.enum(INTENTS);
export const detectedLanguageSchema = z.enum(['hinglish', 'bengali', 'banglish', 'english']);
export const detectedScriptSchema = z.enum(['latin', 'bengali', 'mixed']);

export const idempotencyKeySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_.:-]{8,100}$/, 'Idempotency key must be 8-100 safe characters');

export const chatHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(300),
});

export const budgetContextSchema = z.object({
  allowanceAmount: z.number().nonnegative(),
  totalSpent: z.number().nonnegative(),
  remaining: z.number().nullable(),
  periodType: allowancePeriodTypeSchema,
});

export const aiExpenseRequestSchema = z.object({
  message: z.string().trim().min(1, 'Tell me what you spent on').max(LIMITS.maxMessageLength),
  language: aiLanguageSchema.default('auto'),
  roastMode: roastModeSchema.default('savage'),
  idempotencyKey: idempotencyKeySchema.optional(),
  history: z.array(chatHistoryItemSchema).max(10).optional(),
  budgetContext: budgetContextSchema.optional(),
});

export const aiExpenseAnalysisSchema = z.object({
  intent: intentSchema,
  amount: z.number().positive().max(LIMITS.maxAmount).nullable().default(null),
  description: z.string().trim().min(1).max(LIMITS.maxDescriptionLength).nullable().default(null),
  category: categorySchema.nullable().default(null),
  expense_date: isoDateSchema.nullable().default(null),
  detected_language: detectedLanguageSchema,
  detected_script: detectedScriptSchema,
  roast: z.string().trim().min(1).max(1500),
  saving_tip: z.string().trim().min(1).max(600).nullable().default(null),
  confidence: z.number().min(0).max(1),
  clarification: z.string().trim().min(1).max(600).nullable().default(null),
});

export const aiExpenseResponseSchema = z.object({
  analysis: aiExpenseAnalysisSchema,
  saved: z.boolean(),
  expense: expenseSchema.nullable(),
  source: z.enum(['gemini', 'mock']),
  duplicate: z.boolean().optional(),
});

export const aiRoastRequestSchema = z.object({
  amount: amountSchema,
  description: descriptionSchema,
  category: categorySchema,
  date: isoDateSchema,
  language: aiLanguageSchema.default('auto'),
  roastMode: roastModeSchema.default('savage'),
});

export const aiRoastResponseSchema = z.object({
  roast: z.string().min(1),
  saving_tip: z.string().min(1),
  detected_language: detectedLanguageSchema,
  roast_mode: roastModeSchema,
  source: z.enum(['gemini', 'mock']),
});

export const aiMotivationRequestSchema = z.object({
  situation: z.enum(SITUATIONS),
  mentorId: z.enum(MENTOR_IDS).optional(),
});

export const aiMotivationResponseSchema = z.object({
  mentorId: z.enum(MENTOR_IDS),
  mentorName: z.string(),
  archetype: z.string(),
  situation: z.enum(SITUATIONS),
  dialogue: z.string(),
  source: z.literal('curated'),
});

export const allowancePeriodSchema = z.object({
  start: isoDateSchema,
  end: isoDateSchema,
  active: z.boolean(),
});

export const dashboardSummarySchema = z.object({
  configured: z.boolean(),
  active: z.boolean(),
  allowance: allowanceSchema.nullable(),
  period: allowancePeriodSchema.nullable(),
  totalPocketMoney: z.number(),
  totalSpent: z.number(),
  remaining: z.number().nullable(),
  expenseCountInPeriod: z.number().int().nonnegative(),
  totalExpensesCount: z.number().int().nonnegative(),
  today: isoDateSchema,
  currency: z.literal('INR'),
});

export const guestDataSchema = z.object({
  version: z.literal(GUEST_STORAGE_VERSION),
  expenses: z.array(expenseSchema),
  allowance: allowanceSchema.nullable(),
  savingsBalance: z.number().nonnegative().default(0),
  updatedAt: z.string(),
});

export const expenseImportSchema = z.object({
  expenses: z.array(expenseInputSchema).max(LIMITS.maxImportItems),
  allowance: allowanceInputSchema.nullish(),
});

export type ExpenseInputParsed = z.infer<typeof expenseInputSchema>;
export type ExpenseUpdateParsed = z.infer<typeof expenseUpdateSchema>;
export type AllowanceInputParsed = z.infer<typeof allowanceInputSchema>;
export type AiExpenseRequestParsed = z.infer<typeof aiExpenseRequestSchema>;
export type AiRoastRequestParsed = z.infer<typeof aiRoastRequestSchema>;
export type AiMotivationRequestParsed = z.infer<typeof aiMotivationRequestSchema>;
export type ExpenseImportParsed = z.infer<typeof expenseImportSchema>;

export const emptyGuestData = (): GuestData => ({
  version: GUEST_STORAGE_VERSION,
  expenses: [],
  allowance: null,
  savingsBalance: 0,
  updatedAt: new Date().toISOString(),
});

export interface FinalizedAnalysis {
  analysis: AiExpenseAnalysis;
  shouldSave: boolean;
}

/**
 * Normalises model output into a trustworthy analysis before anything is displayed or saved.
 * - Non-expense intents never carry saveable expense fields.
 * - An expense needs a positive amount, description and confidence above threshold.
 * - Missing category falls back to "Other"; missing date falls back to today in Asia/Kolkata.
 * - Exactly one saving tip is guaranteed for expenses.
 */
export function finalizeExpenseAnalysis(raw: AiExpenseAnalysis, now: Date = new Date()): FinalizedAnalysis {
  const today = todayInIST(now);
  const detectedLanguage = raw.detected_language;
  const detectedScript = raw.detected_script;
  const roast = raw.roast?.trim() || 'Your wallet has notes. Let us hear them.';
  const base = {
    detected_language: detectedLanguage,
    detected_script: detectedScript,
    roast,
    confidence: raw.confidence,
  };

  if (raw.intent === 'bonus') {
    const hasValidBonus = typeof raw.amount === 'number' && Number.isFinite(raw.amount) && raw.amount > 0;
    if (!hasValidBonus || raw.confidence < LIMITS.minConfidenceToSave) {
      return {
        analysis: {
          ...base,
          intent: 'clarification_required',
          amount: null,
          description: null,
          category: null,
          expense_date: null,
          saving_tip: null,
          clarification:
            raw.clarification ??
            'How much bonus or extra pocket money did you get? For example: “Got ₹500 bonus today.”',
        },
        shouldSave: false,
      };
    }
    return {
      analysis: {
        ...base,
        intent: 'bonus',
        amount: Math.round(raw.amount! * 100) / 100,
        description: raw.description?.trim() || 'Bonus',
        category: null,
        expense_date: null,
        saving_tip: raw.saving_tip?.trim() || 'Park at least 30% of this bonus aside before your cravings find out.',
        clarification: null,
      },
      shouldSave: false,
    };
  }

  if (raw.intent !== 'expense') {
    return {
      analysis: {
        ...base,
        intent: raw.intent,
        amount: null,
        description: null,
        category: null,
        expense_date: null,
        saving_tip: null,
        clarification:
          raw.clarification ??
          (raw.intent === 'not_expense'
            ? 'That did not look like an expense. Tell me something you spent money on, like “I spent ₹100 on momos today.”'
            : 'Could you share the amount and what you spent it on? For example: “I spent ₹100 on momos today.”'),
      },
      shouldSave: false,
    };
  }

  const hasValidAmount = typeof raw.amount === 'number' && Number.isFinite(raw.amount) && raw.amount > 0;
  const hasDescription = typeof raw.description === 'string' && raw.description.trim().length > 0;

  if (!hasValidAmount || !hasDescription || raw.confidence < LIMITS.minConfidenceToSave) {
    return {
      analysis: {
        ...base,
        intent: 'clarification_required',
        amount: null,
        description: null,
        category: null,
        expense_date: null,
        saving_tip: null,
        clarification:
          raw.clarification ??
          (!hasValidAmount
            ? 'I could not find the amount with confidence. How much did you spend, in rupees?'
            : !hasDescription
              ? 'What exactly did you spend it on?'
              : 'I am not fully sure I understood that. Can you say it another way, including the amount and what you bought?'),
      },
      shouldSave: false,
    };
  }

  const expenseDate = raw.expense_date && isValidIsoDate(raw.expense_date) ? raw.expense_date : today;
  const savingTip = raw.saving_tip?.trim() || FALLBACK_SAVING_TIP;

  return {
    analysis: {
      ...base,
      intent: 'expense',
      amount: roundCurrency(raw.amount as number),
      description: (raw.description as string).trim(),
      category: raw.category ?? 'Other',
      expense_date: expenseDate,
      saving_tip: savingTip,
      clarification: null,
    },
    shouldSave: true,
  };
}

export function confidenceLabel(confidence: number): string {
  if (confidence >= 0.85) return 'High confidence';
  if (confidence >= LIMITS.minConfidenceToSave) return 'Medium confidence';
  return 'Needs clarification';
}

export function scriptInstructionFor(language: AiExpenseAnalysis['detected_language']): string {
  return getScriptInstruction(language);
}

export function isAiExpenseResponse(value: unknown): value is AiExpenseResponse {
  return aiExpenseResponseSchema.safeParse(value).success;
}

export function parseExpenseInput(value: unknown): ExpenseInput {
  return expenseInputSchema.parse(value);
}

export const familyPersonaSchema = z.enum(['mom', 'dad', 'sibling']);
export type FamilyPersona = z.infer<typeof familyPersonaSchema>;

export const purchaseAdviceRequestSchema = z.object({
  itemName: z.string().trim().min(1, 'What do you want to buy?').max(120),
  price: z.number().finite().positive('Price must be greater than zero.').max(LIMITS.maxAmount),
  persona: familyPersonaSchema.default('mom'),
  allowanceAmount: z.number().finite().nonnegative().nullable().optional(),
  spentAmount: z.number().finite().nonnegative().default(0),
  remainingAmount: z.number().finite().nullable().optional(),
  daysRemaining: z.number().int().min(1).max(366).default(15),
});
export type PurchaseAdviceRequest = z.infer<typeof purchaseAdviceRequestSchema>;

export const purchaseVerdictSchema = z.enum(['buy', 'wait', 'skip']);
export type PurchaseVerdict = z.infer<typeof purchaseVerdictSchema>;

export const purchaseAdviceResponseSchema = z.object({
  persona: familyPersonaSchema,
  verdict: purchaseVerdictSchema,
  headline: z.string(),
  advice: z.string(),
  dailyBudgetBefore: z.number().nullable(),
  dailyBudgetAfter: z.number().nullable(),
  remainingAfter: z.number().nullable(),
  percentOfRemaining: z.number().nullable(),
});
export type PurchaseAdviceResponse = z.infer<typeof purchaseAdviceResponseSchema>;

export const financialCoachRequestSchema = z.object({
  step: z.enum(['start', 'goal', 'plan']),
  answer: z.string().trim().max(240).optional(),
  goal: z.enum(['save', 'essentials', 'reduce_spending', 'plan_purchase']).optional(),
}).superRefine((value, ctx) => {
  if (value.step === 'goal' && !value.goal) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['goal'], message: 'Choose a goal to continue.' });
  if (value.step !== 'goal' && value.goal) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['goal'], message: 'A goal is only accepted in the goal step.' });
});
export const financialCoachResponseSchema = z.object({
  step: z.enum(['goal', 'plan', 'complete']),
  message: z.string().trim().min(1).max(900),
  options: z.array(z.object({ id: z.string().min(1).max(32), label: z.string().trim().min(1).max(100) })).max(4),
  source: z.enum(['grok', 'mock']),
});
export type FinancialCoachRequest = z.infer<typeof financialCoachRequestSchema>;
export type FinancialCoachResponse = z.infer<typeof financialCoachResponseSchema>;

export const roastVoiceRequestSchema = z.object({
  text: z.string().trim().min(1, 'Roast text is required.').max(1000),
  language: z.string().trim().max(32).optional(),
  intensity: roastModeSchema.optional(),
  persona: familyPersonaSchema.optional(),
});
export type RoastVoiceRequest = z.infer<typeof roastVoiceRequestSchema>;

export const documentUploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(1),
  language: aiLanguageSchema.default('auto'),
  roastMode: roastModeSchema.default('savage'),
});
export type DocumentUploadRequest = z.infer<typeof documentUploadRequestSchema>;

export const extractedDocumentItemSchema = z.object({
  amount: z.number().finite().positive().max(LIMITS.maxAmount),
  description: z.string().trim().min(1).max(LIMITS.maxDescriptionLength),
  category: categorySchema,
  date: isoDateSchema,
});
export type ExtractedDocumentItem = z.infer<typeof extractedDocumentItemSchema>;

export const statementTransactionSchema = z.object({
  amount: amountSchema,
  direction: z.enum(['debit', 'credit']),
  description: z.string().trim().min(1).max(120),
  date: isoDateSchema,
  category: categorySchema,
  purposeKnown: z.boolean().default(true),
  merchantType: z.enum(['ecommerce', 'grocery', 'food', 'transport', 'entertainment', 'education', 'personal_care', 'other']).default('other'),
  necessary: z.boolean().default(false),
});
export type StatementTransaction = z.infer<typeof statementTransactionSchema>;
export const statementUploadRequestSchema = z.object({ fileName: z.string().trim().min(1).max(200), mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']), base64Data: z.string().min(1) });
export const statementUploadResponseSchema = z.object({ source: z.enum(['gemini', 'mock']), transactions: z.array(statementTransactionSchema).max(300) });
export const statementConfirmSchema = z.discriminatedUnion('direction', [
  z.object({ direction: z.literal('debit'), amount: amountSchema, description: descriptionSchema, category: categorySchema, date: isoDateSchema }),
  z.object({ direction: z.literal('credit'), amount: amountSchema, source: z.string().trim().min(1).max(120), date: isoDateSchema }),
]);
export type StatementUploadRequest = z.infer<typeof statementUploadRequestSchema>;
export type StatementUploadResponse = z.infer<typeof statementUploadResponseSchema>;
export const statementInsightsRequestSchema = z.object({ transactions: z.array(statementTransactionSchema).min(1).max(300) });
export const statementInsightsResponseSchema = z.object({ byTypeAdvice: z.string().trim().min(1).max(500), byMonthAdvice: z.string().trim().min(1).max(500), source: z.enum(['grok', 'mock']) });
export type StatementInsightsRequest = z.infer<typeof statementInsightsRequestSchema>;
export type StatementInsightsResponse = z.infer<typeof statementInsightsResponseSchema>;
export type StatementConfirm = z.infer<typeof statementConfirmSchema>;

export const documentUploadResponseSchema = z.object({
  source: z.enum(['gemini', 'mock']),
  items: z.array(extractedDocumentItemSchema),
  saved: z.boolean(),
  roast: z.string(),
  saving_tip: z.string(),
});
export type DocumentUploadResponse = z.infer<typeof documentUploadResponseSchema>;
