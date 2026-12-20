import type { Allowance, AllowancePeriod, DashboardSummary, Expense, GmailTransactionSummary } from '../types/index.js';
import {
  endOfMonth,
  endOfWeekSunday,
  isDateWithin,
  roundCurrency,
  startOfMonth,
  startOfWeekMonday,
  todayInIST,
} from './dates.js';

type AllowanceLike = Pick<Allowance, 'amount' | 'periodType' | 'startDate' | 'endDate'>;

/**
 * Computes the current allowance period for a given IST calendar date.
 * Returns null when no allowance is configured or a custom range is incomplete.
 */
export function getAllowancePeriod(allowance: AllowanceLike | null | undefined, today: string): AllowancePeriod | null {
  if (!allowance) return null;

  switch (allowance.periodType) {
    case 'daily':
      return { start: today, end: today, active: true };
    case 'weekly': {
      const start = startOfWeekMonday(today);
      return { start, end: endOfWeekSunday(today), active: true };
    }
    case 'monthly':
      return { start: startOfMonth(today), end: endOfMonth(today), active: true };
    case 'custom': {
      if (!allowance.startDate || !allowance.endDate) return null;
      const active = isDateWithin(today, allowance.startDate, allowance.endDate);
      return { start: allowance.startDate, end: allowance.endDate, active };
    }
    default:
      return null;
  }
}

/**
 * Dashboard summary calculation. Period boundaries are evaluated in Asia/Kolkata.
 * When no allowance is configured, or a custom period is not active, `remaining`
 * is null so the UI never displays a misleading balance.
 */
export function computeDashboardSummary(
  allowance: Allowance | null,
  expenses: Pick<Expense, 'amount' | 'date'>[],
  now: Date = new Date(),
  gmailTransactions: GmailTransactionSummary[] = [],
  savingsBalance = 0,
): DashboardSummary {
  const today = todayInIST(now);
  const base = {
    today,
    currency: 'INR' as const,
    totalExpensesCount: expenses.length + gmailTransactions.filter((transaction) => transaction.type === 'expense').length,
  };

  if (!allowance) {
    return {
      ...base,
      configured: false,
      active: false,
      allowance: null,
      period: null,
      totalPocketMoney: 0,
      totalSpent: 0,
      remaining: null,
      expenseCountInPeriod: 0,
    };
  }

  const period = getAllowancePeriod(allowance, today);
  if (!period) {
    return {
      ...base,
      configured: true,
      active: false,
      allowance,
      period: null,
      totalPocketMoney: 0,
      totalSpent: 0,
      remaining: null,
      expenseCountInPeriod: 0,
    };
  }

  if (!period.active) {
    return {
      ...base,
      configured: true,
      active: false,
      allowance,
      period,
      totalPocketMoney: 0,
      totalSpent: 0,
      remaining: null,
      expenseCountInPeriod: 0,
    };
  }

  const inPeriod = expenses.filter((expense) => isDateWithin(expense.date, period.start, period.end));
  const gmailInPeriod = gmailTransactions.filter((transaction) => isDateWithin(transaction.date, period.start, period.end));
  const gmailExpenses = gmailInPeriod.filter((transaction) => transaction.type === 'expense');
  const credited = gmailInPeriod.filter((transaction) => transaction.type === 'income' || transaction.type === 'refund');
  const totalSpent = roundCurrency(inPeriod.reduce((sum, expense) => sum + expense.amount, 0) + gmailExpenses.reduce((sum, transaction) => sum + transaction.amount, 0));
  const totalPocketMoney = roundCurrency(allowance.amount + credited.reduce((sum, transaction) => sum + transaction.amount, 0));
  const remaining = roundCurrency(totalPocketMoney - totalSpent - savingsBalance);

  return {
    ...base,
    configured: true,
    active: true,
    allowance,
    period,
    totalPocketMoney,
    totalSpent,
    remaining,
    expenseCountInPeriod: inPeriod.length + gmailExpenses.length,
  };
}

/** Maps dashboard numbers to the most relevant mentor situation for display. */
export function inferSituation(summary: DashboardSummary): 'overspending' | 'savings_milestone' | 'within_budget' | 'maintaining_discipline' {
  if (summary.remaining === null) return 'maintaining_discipline';
  if (summary.remaining < 0) return 'overspending';
  if (summary.totalPocketMoney > 0 && summary.remaining >= summary.totalPocketMoney * 0.5) return 'savings_milestone';
  return 'within_budget';
}
