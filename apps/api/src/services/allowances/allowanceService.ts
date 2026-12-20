import {
  computeDashboardSummary,
  type Allowance,
  type AllowanceInput,
  type DashboardSummary,
  type ExpenseImportPayload,
  type ExpenseImportResult,
} from '@pocket-roast/shared';
import type { DataStore } from '../../database/types.js';
import { NotFoundError } from '../../utils/errors.js';

export async function getAllowance(store: DataStore, userId: string): Promise<Allowance | null> {
  return store.allowances.get(userId);
}

export async function setAllowance(store: DataStore, userId: string, input: AllowanceInput): Promise<Allowance> {
  return store.allowances.upsert(userId, input);
}

export async function getDashboardSummary(store: DataStore, userId: string, now: Date = new Date()): Promise<DashboardSummary> {
  const [allowance, expenses, gmailTransactions, savingsBalance] = await Promise.all([
    store.allowances.get(userId), store.expenses.list(userId), store.gmail.listTransactions(userId), store.savings.getBalance(userId),
  ]);
  return computeDashboardSummary(allowance, expenses, now, gmailTransactions, savingsBalance);
}

export async function importGuestData(
  store: DataStore,
  userId: string,
  payload: ExpenseImportPayload,
): Promise<ExpenseImportResult> {
  const outcome = await store.expenses.importMany(userId, payload.expenses);
  let allowanceImported = false;
  if (payload.allowance) {
    await store.allowances.upsert(userId, payload.allowance);
    allowanceImported = true;
  }
  return {
    imported: outcome.inserted,
    skipped: outcome.skipped,
    allowanceImported,
    expenses: outcome.expenses,
  };
}

export function assertOwnedAllowance(allowance: Allowance | null, userId: string): Allowance {
  if (!allowance || allowance.userId !== userId) throw new NotFoundError('No allowance is configured yet.');
  return allowance;
}
