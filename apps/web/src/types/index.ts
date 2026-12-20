import type {
  AiExpenseAnalysis,
  AiExpenseRequest,
  AiRoastRequest,
  Expense,
} from '@pocket-roast/shared';

export type {
  AiExpenseAnalysis,
  AiExpenseRequest,
  AiExpenseResponse,
  AiLanguage,
  AiMotivationRequest,
  AiMotivationResponse,
  AiRoastRequest,
  AiRoastResponse,
  Allowance,
  AllowanceInput,
  AllowancePeriod,
  AllowancePeriodType,
  Category,
  DashboardSummary,
  DetectedLanguage,
  DetectedScript,
  Expense,
  ExpenseImportPayload,
  ExpenseImportResult,
  ExpenseInput,
  ExpenseSource,
  ExpenseUpdateInput,
  GuestData,
  Intent,
  Mentor,
  MentorId,
  MusicMood,
  MusicTrackManifestEntry,
  RoastMode,
  Situation,
} from '@pocket-roast/shared';

export interface HealthResponse {
  status: string;
  service: string;
  time: string;
  ai: { mode: 'mock' | 'gemini' | 'unconfigured'; model: string | null };
  auth: { configured: boolean };
}

export interface ChatUserItem {
  id: string;
  role: 'user';
  text: string;
  createdAt: string;
}

export interface ChatAssistantItem {
  id: string;
  role: 'assistant';
  createdAt: string;
  analysis: AiExpenseAnalysis;
  source: 'gemini' | 'mock';
  saved: boolean;
  expense: Expense | null;
  savedLocally: boolean;
}

export interface ChatStatementItem {
  id: string;
  role: 'statement';
  createdAt: string;
  source: 'gemini' | 'mock';
  transactions: import('@pocket-roast/shared').StatementTransaction[];
}

export type ChatRetry =
  | { kind: 'expense'; payload: AiExpenseRequest; userText: string }
  | { kind: 'roast'; payload: AiRoastRequest; expense: Expense; savedLocally: boolean };

export interface ChatErrorItem {
  id: string;
  role: 'error';
  createdAt: string;
  message: string;
  retry: ChatRetry;
}

export type ChatItem = ChatUserItem | ChatAssistantItem | ChatStatementItem | ChatErrorItem;
