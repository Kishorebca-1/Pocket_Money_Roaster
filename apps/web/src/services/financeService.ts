import type {
  AiExpenseRequest,
  AiExpenseResponse,
  AiMotivationRequest,
  AiMotivationResponse,
  DocumentUploadRequest,
  DocumentUploadResponse,
  PurchaseAdviceRequest,
  PurchaseAdviceResponse,
  FinancialCoachRequest,
  FinancialCoachResponse,
  StatementUploadRequest,
  StatementUploadResponse,
  StatementConfirm,
  StatementInsightsRequest,
  StatementInsightsResponse,
  AiRoastRequest,
  AiRoastResponse,
  Allowance,
  AllowanceInput,
  DashboardSummary,
  Expense,
  ExpenseImportPayload,
  ExpenseImportResult,
  ExpenseInput,
  ExpenseUpdateInput,
  FamilyPersona,
  RoastMode,
} from '@pocket-roast/shared';
import { apiRequest } from '../lib/api';
import type { HealthResponse } from '../types';

/**
 * Thin, typed wrappers around the Pocket Roast REST API. UI components and hooks
 * never call fetch directly, which keeps endpoint details in one place.
 */
export const financeService = {
  async getSmsTransactions(): Promise<Array<{ id: string; sender: string; merchant: string | null; amount: number | null; transaction_type: string; transaction_date: string }>> {
    const response = await apiRequest<{ transactions: Array<{ id: string; sender: string; merchant: string | null; amount: number | null; transaction_type: string; transaction_date: string }> }>('/api/sms/transactions');
    return response.transactions;
  },
  async getSavingsBalance(): Promise<number> {
    const response = await apiRequest<{ balance: number }>('/api/savings');
    return response.balance;
  },
  async changeSavings(amount: number, action: 'deposit' | 'withdraw'): Promise<number> {
    const response = await apiRequest<{ balance: number }>('/api/savings', { method: 'POST', body: { amount, action } });
    return response.balance;
  },
  async getHealth(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>('/api/health', { token: null });
  },

  async listExpenses(): Promise<Expense[]> {
    const response = await apiRequest<{ expenses: Expense[] }>('/api/expenses');
    return response.expenses;
  },

  async createExpense(input: ExpenseInput, idempotencyKey: string): Promise<Expense> {
    const response = await apiRequest<{ expense: Expense }>('/api/expenses', {
      method: 'POST',
      body: input,
      idempotencyKey,
    });
    return response.expense;
  },

  async updateExpense(id: string, patch: ExpenseUpdateInput): Promise<Expense> {
    const response = await apiRequest<{ expense: Expense }>(`/api/expenses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
    });
    return response.expense;
  },

  async deleteExpense(id: string): Promise<void> {
    await apiRequest<{ deleted: boolean }>(`/api/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/api/dashboard/summary');
  },

  async setAllowance(input: AllowanceInput): Promise<Allowance> {
    const response = await apiRequest<{ allowance: Allowance }>('/api/allowance', { method: 'PUT', body: input });
    return response.allowance;
  },

  async importGuestData(payload: ExpenseImportPayload): Promise<ExpenseImportResult> {
    const response = await apiRequest<{ result: ExpenseImportResult }>('/api/expenses/import', {
      method: 'POST',
      body: payload,
    });
    return response.result;
  },

  async analyzeExpense(payload: AiExpenseRequest): Promise<AiExpenseResponse> {
    return apiRequest<AiExpenseResponse>('/api/ai/expense', { method: 'POST', body: payload });
  },

  async roastExpense(payload: AiRoastRequest): Promise<AiRoastResponse> {
    return apiRequest<AiRoastResponse>('/api/ai/roast', { method: 'POST', body: payload });
  },

  async getMotivation(payload: AiMotivationRequest): Promise<AiMotivationResponse> {
    return apiRequest<AiMotivationResponse>('/api/ai/motivation', { method: 'POST', body: payload });
  },

  async getPurchaseAdvice(payload: PurchaseAdviceRequest): Promise<PurchaseAdviceResponse> {
    return apiRequest<PurchaseAdviceResponse>('/api/ai/purchase-advice', { method: 'POST', body: payload });
  },

  async getFinancialCoachTurn(payload: FinancialCoachRequest): Promise<FinancialCoachResponse> {
    return apiRequest<FinancialCoachResponse>('/api/ai/financial-coach', { method: 'POST', body: payload });
  },

  async uploadDocument(payload: DocumentUploadRequest): Promise<DocumentUploadResponse> {
    return apiRequest<DocumentUploadResponse>('/api/ai/upload-document', { method: 'POST', body: payload });
  },
  async uploadStatement(payload: StatementUploadRequest): Promise<StatementUploadResponse> {
    return apiRequest<StatementUploadResponse>('/api/ai/statement/upload', { method: 'POST', body: payload });
  },
  async confirmStatementItem(payload: StatementConfirm): Promise<void> {
    await apiRequest<{ saved: boolean }>('/api/ai/statement/confirm', { method: 'POST', body: payload });
  },
  async getStatementInsights(payload: StatementInsightsRequest): Promise<StatementInsightsResponse> {
    return apiRequest<StatementInsightsResponse>('/api/ai/statement/insights', { method: 'POST', body: payload });
  },

  async getRoastVoice(
    text: string,
    options?: { language?: string; intensity?: RoastMode; persona?: FamilyPersona },
  ): Promise<Blob> {
    const base = (import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    const response = await fetch(`${base}/api/ai/roast-voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        language: options?.language,
        intensity: options?.intensity,
        persona: options?.persona,
      }),
    });
    if (!response.ok) {
      throw new Error('Could not generate roast voice.');
    }
    return response.blob();
  },
};
