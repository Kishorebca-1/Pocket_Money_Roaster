import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type {
  Allowance,
  AllowanceInput,
  Category,
  Expense,
  ExpenseInput,
  ExpenseSource,
  GmailTransactionSummary,
} from '@pocket-roast/shared';
import { AppError } from '../utils/errors.js';
import type {
  AllowanceRepository,
  AuthService,
  AuthUser,
  DataStore,
  ExpenseRepository,
  ImportOutcome,
} from './types.js';

interface ExpenseRow {
  id: string;
  user_id: string;
  amount: number | string;
  description: string;
  category: string;
  expense_date: string;
  source: string;
  created_at: string;
  updated_at: string;
}

interface AllowanceRow {
  id: string;
  user_id: string;
  amount: number | string;
  period_type: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    userId: row.user_id,
    amount: Number(row.amount),
    description: row.description,
    category: row.category as Category,
    date: row.expense_date,
    source: row.source as ExpenseSource,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAllowance(row: AllowanceRow): Allowance {
  return {
    id: row.id,
    userId: row.user_id,
    amount: Number(row.amount),
    periodType: row.period_type as Allowance['periodType'],
    startDate: row.start_date,
    endDate: row.end_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function dbError(operation: string, error: { message?: string; code?: string } | null): AppError {
  console.error(`[database] ${operation} failed`, { code: error?.code, message: error?.message });
  return new AppError(500, 'DATABASE_ERROR', 'We could not complete that request right now. Please try again.');
}

function importKey(input: Pick<ExpenseInput, 'amount' | 'description' | 'category' | 'date'>): string {
  return `${input.date}|${Number(input.amount).toFixed(2)}|${input.description.trim().toLowerCase()}|${input.category}`;
}

export function createSupabaseExpenseRepository(client: SupabaseClient): ExpenseRepository {
  return {
    async list(userId) {
      const { data, error } = await client
        .from('expenses')
        .select('*')
        .eq('user_id', userId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw dbError('list expenses', error);
      return ((data ?? []) as ExpenseRow[]).map(toExpense);
    },

    async get(userId, id) {
      const { data, error } = await client
        .from('expenses')
        .select('*')
        .eq('id', id)
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw dbError('get expense', error);
      return data ? toExpense(data as ExpenseRow) : null;
    },

    async create(userId, input, source) {
      const { data, error } = await client
        .from('expenses')
        .insert({
          id: randomUUID(),
          user_id: userId,
          amount: input.amount,
          description: input.description,
          category: input.category,
          expense_date: input.date,
          source,
        })
        .select('*')
        .single();
      if (error) throw dbError('create expense', error);
      return toExpense(data as ExpenseRow);
    },

    async update(userId, id, patch) {
      const payload: Record<string, unknown> = {};
      if (patch.amount !== undefined) payload.amount = patch.amount;
      if (patch.description !== undefined) payload.description = patch.description;
      if (patch.category !== undefined) payload.category = patch.category;
      if (patch.date !== undefined) payload.expense_date = patch.date;

      const { data, error } = await client
        .from('expenses')
        .update(payload)
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .maybeSingle();
      if (error) throw dbError('update expense', error);
      return data ? toExpense(data as ExpenseRow) : null;
    },

    async remove(userId, id) {
      const { data, error } = await client
        .from('expenses')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id');
      if (error) throw dbError('delete expense', error);
      return (data ?? []).length > 0;
    },

    async importMany(userId, inputs): Promise<ImportOutcome> {
      const { data: existing, error } = await client
        .from('expenses')
        .select('*')
        .eq('user_id', userId)
        .eq('source', 'import');
      if (error) throw dbError('read imported expenses', error);

      const seen = new Set(((existing ?? []) as ExpenseRow[]).map((row) => importKey(toExpense(row))));
      const expenses: Expense[] = [];
      let skipped = 0;

      for (const input of inputs) {
        const key = importKey(input);
        if (seen.has(key)) {
          skipped += 1;
          continue;
        }
        const { data, error: insertError } = await client
          .from('expenses')
          .insert({
            id: randomUUID(),
            user_id: userId,
            amount: input.amount,
            description: input.description,
            category: input.category,
            expense_date: input.date,
            source: 'import',
          })
          .select('*')
          .single();
        if (insertError) throw dbError('import expense', insertError);
        const created = toExpense(data as ExpenseRow);
        expenses.push(created);
        seen.add(key);
      }

      return { inserted: expenses.length, skipped, expenses };
    },
  };
}

export function createSupabaseAllowanceRepository(client: SupabaseClient): AllowanceRepository {
  return {
    async get(userId) {
      const { data, error } = await client
        .from('allowances')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw dbError('get allowance', error);
      return data ? toAllowance(data as AllowanceRow) : null;
    },

    async upsert(userId, input: AllowanceInput) {
      const { data, error } = await client
        .from('allowances')
        .upsert(
          {
            id: randomUUID(),
            user_id: userId,
            amount: input.amount,
            period_type: input.periodType,
            start_date: input.startDate ?? null,
            end_date: input.endDate ?? null,
          },
          { onConflict: 'user_id' },
        )
        .select('*')
        .single();
      if (error) throw dbError('upsert allowance', error);
      return toAllowance(data as AllowanceRow);
    },
  };
}

export function createSupabaseSavingsRepository(client: SupabaseClient): DataStore['savings'] {
  return {
    async getBalance(userId) {
      const { data, error } = await client.from('savings_bank').select('balance').eq('user_id', userId).maybeSingle();
      if (error) throw dbError('get savings balance', error);
      return Number(data?.balance ?? 0);
    },
    async changeBalance(userId, amount, action) {
      const { data, error } = await client.rpc('change_savings_balance', { p_user_id: userId, p_amount: amount, p_action: action });
      if (error) throw dbError('change savings balance', error);
      return Number(data);
    },
  };
}

export function createSupabaseGmailRepository(client: SupabaseClient): DataStore['gmail'] {
  return {
    async listTransactions(userId): Promise<GmailTransactionSummary[]> {
      const { data, error } = await client.from('gmail_transactions').select('amount,transaction_date,transaction_type')
        .eq('user_id', userId).in('transaction_type', ['income', 'expense', 'refund', 'transfer', 'unknown']);
      if (error) throw dbError('list Gmail transactions', error);
      return (data ?? []).map((row) => ({ amount: Number(row.amount), date: row.transaction_date, type: row.transaction_type as GmailTransactionSummary['type'] }));
    },
  };
}

/** Creates a DataStore backed by a request-scoped Supabase client carrying the caller's JWT. */
export function createRequestScopedStore(url: string, publishableKey: string, accessToken: string): DataStore {
  const client = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  return {
    expenses: createSupabaseExpenseRepository(client),
    allowances: createSupabaseAllowanceRepository(client),
    savings: createSupabaseSavingsRepository(client),
    gmail: createSupabaseGmailRepository(client),
  };
}

export function createSupabaseAuthService(url: string, publishableKey: string): AuthService {
  const authClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return {
    async verifyToken(token): Promise<AuthUser | null> {
      try {
        const { data, error } = await authClient.auth.getUser(token);
        if (error || !data.user) return null;
        return { id: data.user.id, email: data.user.email ?? undefined };
      } catch {
        return null;
      }
    },
  };
}
