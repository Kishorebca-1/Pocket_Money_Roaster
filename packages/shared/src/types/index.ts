import type {
  AiLanguage,
  AllowancePeriodType,
  Category,
  DetectedLanguage,
  DetectedScript,
  Intent,
  Mentor,
  MentorId,
  MusicMood,
  RoastMode,
  Situation,
} from '../constants/index.js';

export type {
  AiLanguage,
  AllowancePeriodType,
  Category,
  DetectedLanguage,
  DetectedScript,
  Intent,
  Mentor,
  MentorId,
  MusicMood,
  RoastMode,
  Situation,
};

export type ExpenseSource = 'chat' | 'manual' | 'import';

export interface Expense {
  id: string;
  userId: string | null;
  amount: number;
  description: string;
  category: Category;
  date: string;
  source: ExpenseSource;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseInput {
  amount: number;
  description: string;
  category: Category;
  date: string;
}

export type ExpenseUpdateInput = Partial<ExpenseInput>;

export interface Allowance {
  id: string;
  userId: string | null;
  amount: number;
  periodType: AllowancePeriodType;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AllowanceInput {
  amount: number;
  periodType: AllowancePeriodType;
  startDate?: string | null;
  endDate?: string | null;
}

export interface AllowancePeriod {
  start: string;
  end: string;
  active: boolean;
}

export interface DashboardSummary {
  configured: boolean;
  active: boolean;
  allowance: Allowance | null;
  period: AllowancePeriod | null;
  totalPocketMoney: number;
  totalSpent: number;
  remaining: number | null;
  expenseCountInPeriod: number;
  totalExpensesCount: number;
  today: string;
  currency: 'INR';
}

export interface GmailTransactionSummary {
  amount: number;
  date: string;
  type: 'income' | 'expense' | 'refund' | 'transfer' | 'unknown';
}

export interface AiExpenseAnalysis {
  intent: Intent;
  amount: number | null;
  description: string | null;
  category: Category | null;
  expense_date: string | null;
  detected_language: DetectedLanguage;
  detected_script: DetectedScript;
  roast: string;
  saving_tip: string | null;
  confidence: number;
  clarification: string | null;
}

export interface AiExpenseRequest {
  message: string;
  language: AiLanguage;
  roastMode: RoastMode;
  idempotencyKey?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  budgetContext?: {
    allowanceAmount: number;
    totalSpent: number;
    remaining: number | null;
    periodType: AllowancePeriodType;
  };
}

export interface AiExpenseResponse {
  analysis: AiExpenseAnalysis;
  saved: boolean;
  expense: Expense | null;
  source: 'gemini' | 'mock';
  duplicate?: boolean;
}

export interface AiRoastRequest {
  amount: number;
  description: string;
  category: Category;
  date: string;
  language: AiLanguage;
  roastMode: RoastMode;
}

export interface AiRoastResponse {
  roast: string;
  saving_tip: string;
  detected_language: DetectedLanguage;
  roast_mode: RoastMode;
  source: 'gemini' | 'mock';
}

export interface AiMotivationRequest {
  situation: Situation;
  mentorId?: MentorId;
}

export interface AiMotivationResponse {
  mentorId: MentorId;
  mentorName: string;
  archetype: string;
  situation: Situation;
  dialogue: string;
  source: 'curated';
}

export interface GuestData {
  version: 1;
  expenses: Expense[];
  allowance: Allowance | null;
  savingsBalance: number;
  updatedAt: string;
}

export interface ExpenseImportPayload {
  expenses: ExpenseInput[];
  allowance?: AllowanceInput | null;
}

export interface ExpenseImportResult {
  imported: number;
  skipped: number;
  allowanceImported: boolean;
  expenses: Expense[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export interface MusicTrackManifestEntry {
  mood: MusicMood;
  title: string;
  artist: string;
  src: string;
  licence: string;
  provenance: string;
  loop: boolean;
}
