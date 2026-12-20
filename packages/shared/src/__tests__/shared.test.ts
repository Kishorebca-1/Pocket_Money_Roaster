import { describe, expect, it } from 'vitest';
import {
  addDays,
  aiExpenseAnalysisSchema,
  aiExpenseRequestSchema,
  allowanceInputSchema,
  computeDashboardSummary,
  detectLanguage,
  detectScript,
  endOfMonth,
  endOfWeekSunday,
  expenseInputSchema,
  finalizeExpenseAnalysis,
  getAllowancePeriod,
  inferSituation,
  isValidIsoDate,
  roundCurrency,
  startOfMonth,
  startOfWeekMonday,
  todayInIST,
  type AiExpenseAnalysis,
  type Allowance,
  type Expense,
} from '../index.js';

const baseAnalysis = (overrides: Partial<AiExpenseAnalysis> = {}): AiExpenseAnalysis => ({
  intent: 'expense',
  amount: 100,
  description: 'Momos',
  category: 'Food',
  expense_date: '2026-12-19',
  detected_language: 'hinglish',
  detected_script: 'latin',
  roast: 'Momos again? Your wallet is steaming.',
  saving_tip: 'Split a plate with a friend next time.',
  confidence: 0.95,
  clarification: null,
  ...overrides,
});

describe('date utilities (Asia/Kolkata)', () => {
  it('formats UTC instants into IST calendar dates', () => {
    expect(todayInIST(new Date('2026-12-19T18:29:59Z'))).toBe('2026-12-19');
    expect(todayInIST(new Date('2026-12-19T18:30:00Z'))).toBe('2026-12-20');
    expect(todayInIST(new Date('2026-12-31T18:30:01Z'))).toBe('2027-01-01');
  });

  it('validates ISO dates including leap years', () => {
    expect(isValidIsoDate('2026-12-19')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('19-12-2026')).toBe(false);
  });

  it('computes week and month boundaries', () => {
    expect(startOfWeekMonday('2026-12-19')).toBe('2026-12-14');
    expect(endOfWeekSunday('2026-12-19')).toBe('2026-12-20');
    expect(startOfWeekMonday('2026-12-14')).toBe('2026-12-14');
    expect(startOfMonth('2026-12-19')).toBe('2026-12-01');
    expect(endOfMonth('2026-12-19')).toBe('2026-12-31');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('language detection', () => {
  it('detects Bengali script and mixed script', () => {
    expect(detectScript('আজ ১০০ টাকায় মোমো খেলাম')).toBe('bengali');
    expect(detectScript('Aaj 100 taka diye momos khelam')).toBe('latin');
    const mixed = detectLanguage('আজ momos খেলাম 100 taka');
    expect(mixed.language).toBe('bengali');
    expect(mixed.script).toBe('mixed');
  });

  it('distinguishes Hinglish from Banglish', () => {
    expect(detectLanguage('Maine aaj momos khaya 100 rupaye mein').language).toBe('hinglish');
    expect(detectLanguage('Ami aaj 100 taka diye momos kheyechi').language).toBe('banglish');
  });

  it('falls back to English and respects explicit overrides', () => {
    expect(detectLanguage('I spent 100 rupees on momos today').language).toBe('english');
    expect(detectLanguage('I spent 100 rupees on momos', 'bengali')).toEqual({ language: 'bengali', script: 'bengali' });
    expect(detectLanguage('আজ মোমো খেলাম', 'banglish')).toEqual({ language: 'banglish', script: 'latin' });
    expect(detectLanguage('Ami khelam', 'hinglish')).toEqual({ language: 'hinglish', script: 'latin' });
  });
});

describe('expense schema validation', () => {
  it('accepts valid manual input and trims description', () => {
    const parsed = expenseInputSchema.parse({ amount: 100.456, description: '  Momos  ', category: 'Food', date: '2026-12-19' });
    expect(parsed).toEqual({ amount: 100.46, description: 'Momos', category: 'Food', date: '2026-12-19' });
  });

  it('rejects invalid amounts, categories and dates', () => {
    expect(expenseInputSchema.safeParse({ amount: 0, description: 'x', category: 'Food', date: '2026-12-19' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ amount: -50, description: 'x', category: 'Food', date: '2026-12-19' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ amount: '100', description: 'x', category: 'Food', date: '2026-12-19' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ amount: 10, description: ' ', category: 'Food', date: '2026-12-19' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ amount: 10, description: 'x', category: 'Crypto', date: '2026-12-19' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ amount: 10, description: 'x', category: 'Food', date: '2026-02-30' }).success).toBe(false);
  });

  it('applies AI request defaults', () => {
    const parsed = aiExpenseRequestSchema.parse({ message: '  I spent ₹100 on momos today. ' });
    expect(parsed.language).toBe('auto');
    expect(parsed.roastMode).toBe('savage');
    expect(parsed.message).toBe('I spent ₹100 on momos today.');
  });
});

describe('AI extraction validation', () => {
  const now = new Date('2026-12-19T06:30:00Z');

  it('finalizes a clear expense', () => {
    const { analysis, shouldSave } = finalizeExpenseAnalysis(baseAnalysis(), now);
    expect(shouldSave).toBe(true);
    expect(analysis.intent).toBe('expense');
    expect(analysis.amount).toBe(100);
    expect(analysis.saving_tip).toBeTruthy();
  });

  it('asks for clarification when amount is missing', () => {
    const { analysis, shouldSave } = finalizeExpenseAnalysis(baseAnalysis({ amount: null }), now);
    expect(shouldSave).toBe(false);
    expect(analysis.intent).toBe('clarification_required');
    expect(analysis.amount).toBeNull();
    expect(analysis.saving_tip).toBeNull();
    expect(analysis.clarification).toMatch(/amount/i);
  });

  it('rejects invalid amounts and low confidence', () => {
    expect(finalizeExpenseAnalysis(baseAnalysis({ amount: -5 }), now).shouldSave).toBe(false);
    expect(aiExpenseAnalysisSchema.safeParse(baseAnalysis({ amount: -5 })).success).toBe(false);
    expect(finalizeExpenseAnalysis(baseAnalysis({ confidence: 0.3 }), now).analysis.intent).toBe('clarification_required');
  });

  it('defaults missing date to today in IST and category to Other', () => {
    const lateUtc = new Date('2026-12-19T19:00:00Z');
    const { analysis, shouldSave } = finalizeExpenseAnalysis(
      baseAnalysis({ expense_date: null, category: null }),
      lateUtc,
    );
    expect(shouldSave).toBe(true);
    expect(analysis.expense_date).toBe('2026-12-20');
    expect(analysis.category).toBe('Other');
  });

  it('strips expense fields from non-expense intents', () => {
    const notExpense = finalizeExpenseAnalysis(baseAnalysis({ intent: 'not_expense' }), now);
    expect(notExpense.shouldSave).toBe(false);
    expect(notExpense.analysis.amount).toBeNull();
    expect(notExpense.analysis.saving_tip).toBeNull();
  });
});

describe('allowance schema and calculations', () => {
  const allowance = (overrides: Partial<Allowance> = {}): Allowance => ({
    id: 'a1',
    userId: 'u1',
    amount: 1000,
    periodType: 'monthly',
    startDate: null,
    endDate: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  });
  const expense = (date: string, amount: number): Pick<Expense, 'amount' | 'date'> => ({ date, amount });

  it('requires both dates for custom ranges and forbids them otherwise', () => {
    expect(allowanceInputSchema.safeParse({ amount: 500, periodType: 'custom', startDate: '2026-12-01' }).success).toBe(false);
    expect(allowanceInputSchema.safeParse({ amount: 500, periodType: 'custom', startDate: '2026-12-10', endDate: '2026-12-01' }).success).toBe(false);
    expect(allowanceInputSchema.safeParse({ amount: 500, periodType: 'weekly', startDate: '2026-12-01' }).success).toBe(false);
    const custom = allowanceInputSchema.parse({ amount: 500, periodType: 'custom', startDate: '2026-12-01', endDate: '2026-12-15' });
    expect(custom.startDate).toBe('2026-12-01');
  });

  it('computes daily, weekly and monthly periods', () => {
    expect(getAllowancePeriod(allowance({ periodType: 'daily' }), '2026-12-19')).toEqual({ start: '2026-12-19', end: '2026-12-19', active: true });
    expect(getAllowancePeriod(allowance({ periodType: 'weekly' }), '2026-12-19')).toEqual({ start: '2026-12-14', end: '2026-12-20', active: true });
    expect(getAllowancePeriod(allowance(), '2026-12-19')).toEqual({ start: '2026-12-01', end: '2026-12-31', active: true });
    expect(getAllowancePeriod(allowance({ periodType: 'custom', startDate: '2026-12-01', endDate: '2026-12-15' }), '2026-12-19')).toEqual({ start: '2026-12-01', end: '2026-12-15', active: false });
  });

  it('computes current-period allowance, spend and remaining', () => {
    const expenses = [expense('2026-11-30', 900), expense('2026-12-01', 150.5), expense('2026-12-19', 99.5), expense('2027-01-01', 500)];
    const summary = computeDashboardSummary(allowance(), expenses, new Date('2026-12-19T06:30:00Z'));
    expect(summary.active).toBe(true);
    expect(summary.totalPocketMoney).toBe(1000);
    expect(summary.totalSpent).toBe(250);
    expect(summary.remaining).toBe(750);
    expect(summary.expenseCountInPeriod).toBe(2);
    expect(summary.totalExpensesCount).toBe(4);
    expect(summary.period).toEqual({ start: '2026-12-01', end: '2026-12-31', active: true });
  });

  it('handles overspending and unconfigured periods', () => {
    const over = computeDashboardSummary(allowance({ amount: 100 }), [expense('2026-12-05', 250)], new Date('2026-12-19T06:30:00Z'));
    expect(over.remaining).toBe(-150);
    expect(inferSituation(over)).toBe('overspending');

    const none = computeDashboardSummary(null, [expense('2026-12-05', 250)]);
    expect(none.configured).toBe(false);
    expect(none.remaining).toBeNull();
    expect(none.totalSpent).toBe(0);

    const inactive = computeDashboardSummary(
      allowance({ periodType: 'custom', startDate: '2027-01-01', endDate: '2027-01-31' }),
      [expense('2026-12-05', 250)],
      new Date('2026-12-19T06:30:00Z'),
    );
    expect(inactive.configured).toBe(true);
    expect(inactive.active).toBe(false);
    expect(inactive.remaining).toBeNull();
  });

  it('adds period Gmail debits to spending and credits to available pocket money', () => {
    const summary = computeDashboardSummary(
      allowance({ amount: 1000 }),
      [expense('2026-12-05', 100)],
      new Date('2026-12-19T06:30:00Z'),
      [
        { date: '2026-12-06', amount: 250, type: 'expense' },
        { date: '2026-12-07', amount: 500, type: 'income' },
        { date: '2026-11-30', amount: 75, type: 'refund' },
        { date: '2026-12-08', amount: 80, type: 'transfer' },
      ],
    );
    expect(summary.totalSpent).toBe(350);
    expect(summary.totalPocketMoney).toBe(1500);
    expect(summary.remaining).toBe(1150);
    expect(summary.expenseCountInPeriod).toBe(2);
    expect(summary.totalExpensesCount).toBe(2);
  });

  it('reserves savings from remaining money without counting it as spending', () => {
    const summary = computeDashboardSummary(
      allowance({ amount: 1000 }),
      [expense('2026-12-05', 200)],
      new Date('2026-12-19T06:30:00Z'),
      [],
      300,
    );
    expect(summary.totalPocketMoney).toBe(1000);
    expect(summary.totalSpent).toBe(200);
    expect(summary.remaining).toBe(500);
  });

  it('rounds currency safely', () => {
    expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
    expect(inferSituation(computeDashboardSummary(allowance({ amount: 1000 }), [expense('2026-12-02', 100)], new Date('2026-12-19T06:30:00Z')))).not.toBe('overspending');
  });
});
