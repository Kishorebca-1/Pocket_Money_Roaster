import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import type {
  Allowance,
  AllowanceInput,
  Category,
  Expense,
  ExpenseInput,
  ExpenseSource,
  GmailTransactionSummary,
} from '@pocket-roast/shared';
import type { SmsWebhookIngestFn } from '../services/smsService.js';
import { AppError, UnauthorizedError } from '../utils/errors.js';
import type {
  AllowanceRepository,
  DataStore,
  ExpenseRepository,
  ImportOutcome,
  SmsDeviceSummary,
  SmsRepository,
  SmsTransactionRecord,
} from './types.js';

interface ExpenseRow {
  id: string;
  user_id: string;
  amount: number | string;
  description: string;
  category: string;
  expense_date: string;
  source: string;
  created_at: Date | string;
  updated_at: Date | string;
}

interface AllowanceRow {
  id: string;
  user_id: string;
  amount: number | string;
  period_type: string;
  start_date: string | null;
  end_date: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface SmsDeviceRow {
  id: string;
  name: string;
  created_at: Date | string;
  revoked_at: Date | string | null;
  last_received_at: Date | string | null;
  last_processed_at: Date | string | null;
}

interface SmsTransactionRow {
  id: string;
  sender: string;
  amount: number | string | null;
  transaction_type: string;
  merchant: string | null;
  transaction_date: Date | string;
  reference_id: string | null;
  account_identifier: string | null;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function toNullableIso(value: Date | string | null): string | null {
  return value === null ? null : toIso(value);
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
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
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
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function toSmsDevice(row: SmsDeviceRow): SmsDeviceSummary {
  return {
    id: row.id,
    name: row.name,
    created_at: toIso(row.created_at),
    revoked_at: toNullableIso(row.revoked_at),
    last_received_at: toNullableIso(row.last_received_at),
    last_processed_at: toNullableIso(row.last_processed_at),
  };
}

function toSmsTransaction(row: SmsTransactionRow): SmsTransactionRecord {
  return {
    id: row.id,
    sender: row.sender,
    amount: row.amount === null ? null : Number(row.amount),
    transaction_type: row.transaction_type as SmsTransactionRecord['transaction_type'],
    merchant: row.merchant,
    transaction_date: toIso(row.transaction_date),
    reference_id: row.reference_id,
    account_identifier: row.account_identifier,
    created_at: toIso(row.created_at),
  };
}

function dbError(operation: string, error: unknown): AppError {
  const err = error as { code?: string; message?: string } | null;
  console.error(`[database] ${operation} failed`, { code: err?.code, message: err?.message });
  return new AppError(500, 'DATABASE_ERROR', 'We could not complete that request right now. Please try again.');
}

function importKey(input: Pick<ExpenseInput, 'amount' | 'description' | 'category' | 'date'>): string {
  return `${input.date}|${Number(input.amount).toFixed(2)}|${input.description.trim().toLowerCase()}|${input.category}`;
}

export function normalizePgConnectionString(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
    const useLibpqCompat = parsed.searchParams.get('uselibpqcompat')?.toLowerCase();
    if (
      !useLibpqCompat &&
      (sslMode === 'require' || sslMode === 'prefer' || sslMode === 'verify-ca')
    ) {
      parsed.searchParams.set('sslmode', 'verify-full');
      return parsed.toString();
    }
    return connectionString;
  } catch {
    return connectionString;
  }
}

export function createPgPool(databaseUrl: string): Pool {
  return new Pool({
    connectionString: normalizePgConnectionString(databaseUrl),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

const EXPENSE_COLUMNS = `
  id,
  user_id,
  amount,
  description,
  category,
  to_char(expense_date, 'YYYY-MM-DD') as expense_date,
  source,
  created_at,
  updated_at
`;

const ALLOWANCE_COLUMNS = `
  id,
  user_id,
  amount,
  period_type,
  to_char(start_date, 'YYYY-MM-DD') as start_date,
  to_char(end_date, 'YYYY-MM-DD') as end_date,
  created_at,
  updated_at
`;

export function createPostgresExpenseRepository(pool: Pool): ExpenseRepository {
  return {
    async list(userId) {
      try {
        const { rows } = await pool.query<ExpenseRow>(
          `select ${EXPENSE_COLUMNS}
           from public.expenses
           where user_id = $1
           order by expense_date desc, created_at desc`,
          [userId],
        );
        return rows.map(toExpense);
      } catch (error) {
        throw dbError('list expenses', error);
      }
    },

    async get(userId, id) {
      try {
        const { rows } = await pool.query<ExpenseRow>(
          `select ${EXPENSE_COLUMNS}
           from public.expenses
           where id = $1 and user_id = $2
           limit 1`,
          [id, userId],
        );
        return rows[0] ? toExpense(rows[0]) : null;
      } catch (error) {
        throw dbError('get expense', error);
      }
    },

    async create(userId, input, source) {
      try {
        const { rows } = await pool.query<ExpenseRow>(
          `insert into public.expenses (id, user_id, amount, description, category, expense_date, source)
           values ($1, $2, $3, $4, $5, $6::date, $7)
           returning ${EXPENSE_COLUMNS}`,
          [randomUUID(), userId, input.amount, input.description, input.category, input.date, source],
        );
        return toExpense(rows[0]!);
      } catch (error) {
        throw dbError('create expense', error);
      }
    },

    async update(userId, id, patch) {
      const sets: string[] = [];
      const values: unknown[] = [];
      let idx = 1;

      if (patch.amount !== undefined) {
        sets.push(`amount = $${idx++}`);
        values.push(patch.amount);
      }
      if (patch.description !== undefined) {
        sets.push(`description = $${idx++}`);
        values.push(patch.description);
      }
      if (patch.category !== undefined) {
        sets.push(`category = $${idx++}`);
        values.push(patch.category);
      }
      if (patch.date !== undefined) {
        sets.push(`expense_date = $${idx++}::date`);
        values.push(patch.date);
      }

      if (sets.length === 0) {
        return this.get(userId, id);
      }

      values.push(id, userId);
      try {
        const { rows } = await pool.query<ExpenseRow>(
          `update public.expenses
           set ${sets.join(', ')}
           where id = $${idx++} and user_id = $${idx}
           returning ${EXPENSE_COLUMNS}`,
          values,
        );
        return rows[0] ? toExpense(rows[0]) : null;
      } catch (error) {
        throw dbError('update expense', error);
      }
    },

    async remove(userId, id) {
      try {
        const { rowCount } = await pool.query(
          `delete from public.expenses where id = $1 and user_id = $2`,
          [id, userId],
        );
        return (rowCount ?? 0) > 0;
      } catch (error) {
        throw dbError('delete expense', error);
      }
    },

    async importMany(userId, inputs): Promise<ImportOutcome> {
      try {
        const { rows: existing } = await pool.query<ExpenseRow>(
          `select ${EXPENSE_COLUMNS}
           from public.expenses
           where user_id = $1 and source = 'import'`,
          [userId],
        );

        const seen = new Set(existing.map((row) => importKey(toExpense(row))));
        const expenses: Expense[] = [];
        let skipped = 0;

        for (const input of inputs) {
          const key = importKey(input);
          if (seen.has(key)) {
            skipped += 1;
            continue;
          }
          const { rows } = await pool.query<ExpenseRow>(
            `insert into public.expenses (id, user_id, amount, description, category, expense_date, source)
             values ($1, $2, $3, $4, $5, $6::date, 'import')
             returning ${EXPENSE_COLUMNS}`,
            [randomUUID(), userId, input.amount, input.description, input.category, input.date],
          );
          const created = toExpense(rows[0]!);
          expenses.push(created);
          seen.add(key);
        }

        return { inserted: expenses.length, skipped, expenses };
      } catch (error) {
        throw dbError('import expenses', error);
      }
    },
  };
}

export function createPostgresAllowanceRepository(pool: Pool): AllowanceRepository {
  return {
    async get(userId) {
      try {
        const { rows } = await pool.query<AllowanceRow>(
          `select ${ALLOWANCE_COLUMNS}
           from public.allowances
           where user_id = $1
           limit 1`,
          [userId],
        );
        return rows[0] ? toAllowance(rows[0]) : null;
      } catch (error) {
        throw dbError('get allowance', error);
      }
    },

    async upsert(userId, input: AllowanceInput) {
      try {
        const { rows } = await pool.query<AllowanceRow>(
          `insert into public.allowances (id, user_id, amount, period_type, start_date, end_date)
           values ($1, $2, $3, $4, $5::date, $6::date)
           on conflict (user_id) do update
             set amount = excluded.amount,
                 period_type = excluded.period_type,
                 start_date = excluded.start_date,
                 end_date = excluded.end_date
           returning ${ALLOWANCE_COLUMNS}`,
          [
            randomUUID(),
            userId,
            input.amount,
            input.periodType,
            input.startDate ?? null,
            input.endDate ?? null,
          ],
        );
        return toAllowance(rows[0]!);
      } catch (error) {
        throw dbError('upsert allowance', error);
      }
    },
  };
}

export function createPostgresSavingsRepository(pool: Pool): DataStore['savings'] {
  return {
    async getBalance(userId) {
      try {
        const { rows } = await pool.query<{ balance: number | string }>(
          `select balance from public.savings_bank where user_id = $1 limit 1`,
          [userId],
        );
        return Number(rows[0]?.balance ?? 0);
      } catch (error) {
        const pgErr = error as { code?: string } | null;
        if (pgErr?.code === '42P01') return 0;
        throw dbError('get savings balance', error);
      }
    },
    async changeBalance(userId, amount, action) {
      try {
        const { rows } = await pool.query<{ balance: number | string }>(
          `select public.change_savings_balance($1, $2, $3) as balance`,
          [userId, amount, action],
        );
        return Number(rows[0]?.balance ?? 0);
      } catch (error) {
        throw dbError('change savings balance', error);
      }
    },
  };
}

export function createPostgresGmailRepository(pool: Pool): DataStore['gmail'] {
  return {
    async listTransactions(userId): Promise<GmailTransactionSummary[]> {
      try {
        const { rows } = await pool.query<{
          amount: number | string;
          transaction_date: Date | string;
          transaction_type: string;
        }>(
          `select amount, transaction_date, transaction_type
           from public.gmail_transactions
           where user_id = $1
             and transaction_type in ('income', 'expense', 'refund', 'transfer', 'unknown')`,
          [userId],
        );
        return rows.map((row) => ({
          amount: Number(row.amount),
          date: toIso(row.transaction_date),
          type: row.transaction_type as GmailTransactionSummary['type'],
        }));
      } catch (error) {
        const pgErr = error as { code?: string } | null;
        if (pgErr?.code === '42P01') return [];
        throw dbError('list Gmail transactions', error);
      }
    },
  };
}

export function createPostgresSmsRepository(pool: Pool): SmsRepository {
  return {
    async createDevice(userId, params) {
      try {
        await pool.query(
          `insert into public.sms_devices (id, user_id, name, token_hash, encrypted_token)
           values ($1, $2, $3, $4, $5)`,
          [params.id, userId, params.name, params.tokenHash, params.encryptedToken],
        );
      } catch (error) {
        throw dbError('create SMS device', error);
      }
    },

    async listDevices(userId) {
      try {
        const { rows } = await pool.query<SmsDeviceRow>(
          `select id, name, created_at, revoked_at, last_received_at, last_processed_at
           from public.sms_devices
           where user_id = $1
           order by created_at desc`,
          [userId],
        );
        return rows.map(toSmsDevice);
      } catch (error) {
        throw dbError('list SMS devices', error);
      }
    },

    async regenerateDevice(userId, id, params) {
      try {
        const { rows } = await pool.query<{ id: string; name: string }>(
          `update public.sms_devices
           set token_hash = $1,
               encrypted_token = $2,
               revoked_at = null
           where id = $3 and user_id = $4
           returning id, name`,
          [params.tokenHash, params.encryptedToken, id, userId],
        );
        return rows[0] ?? null;
      } catch (error) {
        throw dbError('regenerate SMS device', error);
      }
    },

    async revokeDevice(userId, id) {
      try {
        await pool.query(
          `update public.sms_devices
           set revoked_at = now()
           where id = $1 and user_id = $2`,
          [id, userId],
        );
      } catch (error) {
        throw dbError('revoke SMS device', error);
      }
    },

    async listTransactions(userId) {
      try {
        const { rows } = await pool.query<SmsTransactionRow>(
          `select id, sender, amount, transaction_type, merchant, transaction_date, reference_id, account_identifier, created_at
           from public.sms_transactions
           where user_id = $1
           order by transaction_date desc
           limit 100`,
          [userId],
        );
        return rows.map(toSmsTransaction);
      } catch (error) {
        throw dbError('list SMS transactions', error);
      }
    },
  };
}

export function createPostgresStore(pool: Pool): DataStore {
  return {
    expenses: createPostgresExpenseRepository(pool),
    allowances: createPostgresAllowanceRepository(pool),
    savings: createPostgresSavingsRepository(pool),
    gmail: createPostgresGmailRepository(pool),
    sms: createPostgresSmsRepository(pool),
  };
}

export function createPostgresSmsWebhookIngest(pool: Pool): SmsWebhookIngestFn {
  return async (params) => {
    let result: { ok?: boolean; processed?: boolean; duplicate?: boolean } | null = null;
    try {
      const { rows } = await pool.query<{
        result: { ok?: boolean; processed?: boolean; duplicate?: boolean } | null;
      }>(
        `select public.ingest_sms_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7, $8, $9) as result`,
        [
          params.tokenHash,
          params.sender,
          params.amount,
          params.transactionType,
          params.merchant,
          params.transactionDate,
          params.referenceId,
          params.accountIdentifier,
          params.fingerprint,
        ],
      );
      result = rows[0]?.result ?? null;
    } catch (error) {
      throw dbError('ingest SMS webhook', error);
    }

    if (!result?.ok) {
      throw new UnauthorizedError('Device credential is invalid or revoked.');
    }

    return {
      ok: true,
      processed: Boolean(result.processed),
      duplicate: Boolean(result.duplicate),
    };
  };
}
