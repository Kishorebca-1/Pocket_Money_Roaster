import { randomUUID } from 'node:crypto';
import type { Allowance, Expense, ExpenseInput, ExpenseSource } from '@pocket-roast/shared';
import type { DataStore, ImportOutcome, SmsDeviceSummary, SmsTransactionRecord } from './types.js';

interface UserState {
  expenses: Expense[];
  allowance: Allowance | null;
  savingsBalance: number;
  gmailTransactions: Array<{ amount: number; date: string; type: 'income' | 'expense' | 'refund' | 'transfer' | 'unknown' }>;
  smsDevices: Array<SmsDeviceSummary & { tokenHash: string; encryptedToken: string }>;
  smsTransactions: SmsTransactionRecord[];
}

function importKey(input: Pick<ExpenseInput, 'amount' | 'description' | 'category' | 'date'>): string {
  return `${input.date}|${Number(input.amount).toFixed(2)}|${input.description.trim().toLowerCase()}|${input.category}`;
}

/**
 * In-memory DataStore used exclusively by automated tests. It mirrors the ownership
 * scoping of the Supabase + RLS implementation: every operation is filtered by the
 * authenticated user's id, so one user can never read or mutate another user's rows.
 */
export interface MemoryBackend {
  createStoreForUser(userId: string): DataStore;
  seedExpense(userId: string, expense: Expense): void;
  getUserState(userId: string): UserState;
}

export function createMemoryBackend(): MemoryBackend {
  const users = new Map<string, UserState>();

  const stateFor = (userId: string): UserState => {
    let state = users.get(userId);
    if (!state) {
      state = {
        expenses: [],
        allowance: null,
        savingsBalance: 0,
        gmailTransactions: [],
        smsDevices: [],
        smsTransactions: [],
      };
      users.set(userId, state);
    }
    return state;
  };

  return {
    createStoreForUser(userId: string): DataStore {
      return {
        expenses: {
          async list(ownerId) {
            if (ownerId !== userId) return [];
            return stateFor(userId).expenses
              .slice()
              .sort((a, b) => (b.date === a.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
          },
          async get(ownerId, id) {
            if (ownerId !== userId) return null;
            return stateFor(userId).expenses.find((expense) => expense.id === id) ?? null;
          },
          async create(ownerId, input, source: ExpenseSource) {
            const now = new Date().toISOString();
            const expense: Expense = {
              id: randomUUID(),
              userId: ownerId,
              amount: input.amount,
              description: input.description,
              category: input.category,
              date: input.date,
              source,
              createdAt: now,
              updatedAt: now,
            };
            stateFor(userId).expenses.push(expense);
            return expense;
          },
          async update(ownerId, id, patch) {
            if (ownerId !== userId) return null;
            const state = stateFor(userId);
            const index = state.expenses.findIndex((expense) => expense.id === id);
            if (index === -1) return null;
            const current = state.expenses[index]!;
            const updated: Expense = {
              ...current,
              amount: patch.amount ?? current.amount,
              description: patch.description ?? current.description,
              category: patch.category ?? current.category,
              date: patch.date ?? current.date,
              updatedAt: new Date().toISOString(),
            };
            state.expenses[index] = updated;
            return updated;
          },
          async remove(ownerId, id) {
            if (ownerId !== userId) return false;
            const state = stateFor(userId);
            const before = state.expenses.length;
            state.expenses = state.expenses.filter((expense) => expense.id !== id);
            return state.expenses.length < before;
          },
          async importMany(ownerId, inputs): Promise<ImportOutcome> {
            const state = stateFor(userId);
            const seen = new Set(
              state.expenses.filter((expense) => expense.source === 'import').map((expense) => importKey(expense)),
            );
            const expenses: Expense[] = [];
            let skipped = 0;
            for (const input of inputs) {
              const key = importKey(input);
              if (seen.has(key)) {
                skipped += 1;
                continue;
              }
              const now = new Date().toISOString();
              const created: Expense = {
                id: randomUUID(),
                userId: ownerId,
                amount: input.amount,
                description: input.description,
                category: input.category,
                date: input.date,
                source: 'import',
                createdAt: now,
                updatedAt: now,
              };
              state.expenses.push(created);
              expenses.push(created);
              seen.add(key);
            }
            return { inserted: expenses.length, skipped, expenses };
          },
        },
        allowances: {
          async get(ownerId) {
            if (ownerId !== userId) return null;
            return stateFor(userId).allowance;
          },
          async upsert(ownerId, input) {
            const state = stateFor(userId);
            const now = new Date().toISOString();
            const allowance: Allowance = {
              id: state.allowance?.id ?? randomUUID(),
              userId: ownerId,
              amount: input.amount,
              periodType: input.periodType,
              startDate: input.startDate ?? null,
              endDate: input.endDate ?? null,
              createdAt: state.allowance?.createdAt ?? now,
              updatedAt: now,
            };
            state.allowance = allowance;
            return allowance;
          },
        },
        savings: {
          async getBalance(ownerId) { return ownerId === userId ? stateFor(userId).savingsBalance : 0; },
          async changeBalance(ownerId, amount, action) {
            if (ownerId !== userId) throw new Error('Savings account not found.');
            const state = stateFor(userId);
            const next = Math.round((state.savingsBalance + (action === 'deposit' ? amount : -amount)) * 100) / 100;
            if (next < 0) throw new Error('Insufficient savings balance.');
            state.savingsBalance = next;
            return next;
          },
        },
        gmail: {
          async listTransactions(ownerId) { return ownerId === userId ? stateFor(userId).gmailTransactions.slice() : []; },
        },
        sms: {
          async createDevice(ownerId, params) {
            if (ownerId !== userId) return;
            stateFor(userId).smsDevices.unshift({
              id: params.id,
              name: params.name,
              tokenHash: params.tokenHash,
              encryptedToken: params.encryptedToken,
              created_at: new Date().toISOString(),
              revoked_at: null,
              last_received_at: null,
              last_processed_at: null,
            });
          },
          async listDevices(ownerId) {
            if (ownerId !== userId) return [];
            return stateFor(userId).smsDevices.map(({ tokenHash: _th, encryptedToken: _et, ...rest }) => rest);
          },
          async regenerateDevice(ownerId, id, params) {
            if (ownerId !== userId) return null;
            const device = stateFor(userId).smsDevices.find((d) => d.id === id);
            if (!device) return null;
            device.tokenHash = params.tokenHash;
            device.encryptedToken = params.encryptedToken;
            device.revoked_at = null;
            return { id: device.id, name: device.name };
          },
          async revokeDevice(ownerId, id) {
            if (ownerId !== userId) return;
            const device = stateFor(userId).smsDevices.find((d) => d.id === id);
            if (device) device.revoked_at = new Date().toISOString();
          },
          async listTransactions(ownerId) {
            if (ownerId !== userId) return [];
            return stateFor(userId).smsTransactions.slice();
          },
        },
      };
    },
    seedExpense(userId, expense) {
      stateFor(userId).expenses.push(expense);
    },
    getUserState(userId) {
      return stateFor(userId);
    },
  };
}
