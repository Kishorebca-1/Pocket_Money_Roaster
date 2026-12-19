import type { Expense, ExpenseInput, ExpenseSource, ExpenseUpdateInput } from '@pocket-roast/shared';
import type { DataStore } from '../../database/types.js';
import { NotFoundError } from '../../utils/errors.js';

export async function listExpenses(store: DataStore, userId: string): Promise<Expense[]> {
  return store.expenses.list(userId);
}

export async function getExpense(store: DataStore, userId: string, id: string): Promise<Expense> {
  const expense = await store.expenses.get(userId, id);
  if (!expense) throw new NotFoundError('That expense does not exist or is not yours.');
  return expense;
}

export async function createExpense(
  store: DataStore,
  userId: string,
  input: ExpenseInput,
  source: ExpenseSource = 'manual',
): Promise<Expense> {
  return store.expenses.create(userId, input, source);
}

export async function updateExpense(
  store: DataStore,
  userId: string,
  id: string,
  patch: ExpenseUpdateInput,
): Promise<Expense> {
  const updated = await store.expenses.update(userId, id, patch);
  if (!updated) throw new NotFoundError('That expense does not exist or is not yours.');
  return updated;
}

export async function deleteExpense(store: DataStore, userId: string, id: string): Promise<void> {
  const deleted = await store.expenses.remove(userId, id);
  if (!deleted) throw new NotFoundError('That expense does not exist or is not yours.');
}
