import { useMemo, useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  computeDashboardSummary,
  type Allowance,
  type AllowanceInput,
  type DashboardSummary,
  type Expense,
  type ExpenseImportPayload,
  type ExpenseImportResult,
  type ExpenseInput,
  type ExpenseSource,
  type ExpenseUpdateInput,
  type GuestData,
} from '@pocket-roast/shared';
import { useAuth } from '../contexts/AuthContext';
import { newIdempotencyKey } from '../lib/idempotency';
import { financeService } from '../services/financeService';
import {
  getGuestSnapshot,
  guestCreateExpense,
  guestDeleteExpense,
  guestSetAllowance,
  guestChangeSavings,
  guestUpdateExpense,
  sortExpenses,
  subscribeGuestData,
} from '../store/guestStore';

export function useGuestData(): GuestData {
  return useSyncExternalStore(subscribeGuestData, getGuestSnapshot, getGuestSnapshot);
}

function invalidateFinance(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: ['finance'] });
}

export interface ExpenseListState {
  expenses: Expense[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

export function useExpenseList(): ExpenseListState {
  const { user } = useAuth();
  const guestData = useGuestData();
  const query = useQuery({
    queryKey: ['finance', user?.id, 'expenses'],
    queryFn: () => financeService.listExpenses(),
    enabled: Boolean(user),
  });
  const guestExpenses = useMemo(() => sortExpenses(guestData.expenses), [guestData.expenses]);

  if (user) {
    return {
      expenses: query.data ?? [],
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      isFetching: query.isFetching,
      refetch: async () => query.refetch(),
    };
  }
  return {
    expenses: guestExpenses,
    isLoading: false,
    isError: false,
    error: null,
    isFetching: false,
    refetch: async () => undefined,
  };
}

export interface DashboardState {
  summary: DashboardSummary | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => Promise<unknown>;
}

export function useDashboardSummary(): DashboardState {
  const { user } = useAuth();
  const guestData = useGuestData();
  const query = useQuery({
    queryKey: ['finance', user?.id, 'dashboard'],
    queryFn: () => financeService.getDashboardSummary(),
    enabled: Boolean(user),
  });
  const guestSummary = useMemo(
    () => computeDashboardSummary(guestData.allowance, guestData.expenses, new Date(), [], guestData.savingsBalance),
    [guestData.allowance, guestData.expenses, guestData.savingsBalance],
  );

  if (user) {
    return {
      summary: query.data ?? null,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: async () => query.refetch(),
    };
  }
  return {
    summary: guestSummary,
    isLoading: false,
    isError: false,
    error: null,
    refetch: async () => undefined,
  };
}

export interface FinanceActions {
  createExpense: (input: ExpenseInput, options?: { idempotencyKey?: string; source?: ExpenseSource }) => Promise<Expense>;
  updateExpense: (id: string, patch: ExpenseUpdateInput) => Promise<Expense>;
  deleteExpense: (id: string) => Promise<void>;
  setAllowance: (input: AllowanceInput) => Promise<Allowance>;
  importGuestData: (payload: ExpenseImportPayload) => Promise<ExpenseImportResult>;
}

/**
 * Unified finance actions. Signed-in users go through the API (and React Query cache
 * invalidation); guests mutate the versioned browser store directly so the dashboard
 * and history stay in sync immediately.
 */
export function useFinanceActions(): FinanceActions {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (vars: { input: ExpenseInput; idempotencyKey: string }) =>
      financeService.createExpense(vars.input, vars.idempotencyKey),
    onSuccess: () => invalidateFinance(queryClient),
  });

  const updateMutation = useMutation({
    mutationFn: (vars: { id: string; patch: ExpenseUpdateInput }) => financeService.updateExpense(vars.id, vars.patch),
    onSuccess: () => invalidateFinance(queryClient),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => financeService.deleteExpense(id),
    onSuccess: () => invalidateFinance(queryClient),
  });

  const allowanceMutation = useMutation({
    mutationFn: (input: AllowanceInput) => financeService.setAllowance(input),
    onSuccess: () => invalidateFinance(queryClient),
  });

  return {
    async createExpense(input, options) {
      if (user) {
        return createMutation.mutateAsync({
          input,
          idempotencyKey: options?.idempotencyKey ?? newIdempotencyKey('manual'),
        });
      }
      return guestCreateExpense(input, { source: options?.source ?? 'manual' });
    },

    async updateExpense(id, patch) {
      if (user) return updateMutation.mutateAsync({ id, patch });
      return guestUpdateExpense(id, patch);
    },

    async deleteExpense(id) {
      if (user) {
        await deleteMutation.mutateAsync(id);
        return;
      }
      guestDeleteExpense(id);
    },

    async setAllowance(input) {
      if (user) return allowanceMutation.mutateAsync(input);
      return guestSetAllowance(input);
    },

    async importGuestData(payload) {
      const result = await financeService.importGuestData(payload);
      await queryClient.invalidateQueries();
      return result;
    },
  };
}

export function useSavingsBalance() {
  const { user } = useAuth();
  const guestData = useGuestData();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['finance', user?.id, 'savings'], queryFn: financeService.getSavingsBalance, enabled: Boolean(user) });
  const mutation = useMutation({ mutationFn: (input: { amount: number; action: 'deposit' | 'withdraw' }) => financeService.changeSavings(input.amount, input.action), onSuccess: (balance) => { queryClient.setQueryData(['finance', user?.id, 'savings'], balance); void invalidateFinance(queryClient); } });
  return {
    balance: user ? query.data ?? 0 : guestData.savingsBalance,
    isLoading: Boolean(user) && query.isLoading,
    async change(amount: number, action: 'deposit' | 'withdraw') {
      if (user) return mutation.mutateAsync({ amount, action });
      return guestChangeSavings(amount, action);
    },
  };
}
