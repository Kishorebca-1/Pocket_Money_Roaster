import type {
  GmailTransactionSummary,
  Allowance,
  AllowanceInput,
  Expense,
  ExpenseInput,
  ExpenseSource,
  ExpenseUpdateInput,
} from '@pocket-roast/shared';

export interface ImportOutcome {
  inserted: number;
  skipped: number;
  expenses: Expense[];
}

/**
 * Persistence port for expenses. Every method is scoped by userId; the Supabase
 * implementation additionally runs through a request-scoped client carrying the
 * user's JWT so Row Level Security is always enforced by PostgreSQL.
 */
export interface ExpenseRepository {
  list(userId: string): Promise<Expense[]>;
  get(userId: string, id: string): Promise<Expense | null>;
  create(userId: string, input: ExpenseInput, source: ExpenseSource): Promise<Expense>;
  update(userId: string, id: string, patch: ExpenseUpdateInput): Promise<Expense | null>;
  remove(userId: string, id: string): Promise<boolean>;
  importMany(userId: string, inputs: ExpenseInput[]): Promise<ImportOutcome>;
}

export interface AllowanceRepository {
  get(userId: string): Promise<Allowance | null>;
  upsert(userId: string, input: AllowanceInput): Promise<Allowance>;
}

export interface SavingsRepository {
  getBalance(userId: string): Promise<number>;
  changeBalance(userId: string, amount: number, action: 'deposit' | 'withdraw'): Promise<number>;
}

export interface GmailRepository {
  listTransactions(userId: string): Promise<GmailTransactionSummary[]>;
}

export interface SmsDeviceSummary {
  id: string;
  name: string;
  created_at: string;
  revoked_at: string | null;
  last_received_at: string | null;
  last_processed_at: string | null;
}

export interface SmsTransactionRecord {
  id: string;
  sender: string;
  amount: number | null;
  transaction_type: 'income' | 'expense' | 'refund' | 'transfer' | 'unknown';
  merchant: string | null;
  transaction_date: string;
  reference_id: string | null;
  account_identifier: string | null;
  created_at: string;
}

export interface SmsRepository {
  createDevice(
    userId: string,
    params: { id: string; name: string; tokenHash: string; encryptedToken: string },
  ): Promise<void>;
  listDevices(userId: string): Promise<SmsDeviceSummary[]>;
  regenerateDevice(
    userId: string,
    id: string,
    params: { tokenHash: string; encryptedToken: string },
  ): Promise<{ id: string; name: string } | null>;
  revokeDevice(userId: string, id: string): Promise<void>;
  listTransactions(userId: string): Promise<SmsTransactionRecord[]>;
}

export interface DataStore {
  expenses: ExpenseRepository;
  allowances: AllowanceRepository;
  savings: SavingsRepository;
  gmail: GmailRepository;
  sms: SmsRepository;
}

export interface AuthUser {
  id: string;
  email?: string;
}

export interface AuthService {
  verifyToken(token: string): Promise<AuthUser | null>;
}
