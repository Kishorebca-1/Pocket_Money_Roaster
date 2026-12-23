import { useEffect, useRef, useState } from 'react';
import { Plus, Settings2 } from 'lucide-react';
import type { AllowanceInput, Expense, ExpenseInput } from '@pocket-roast/shared';
import { useFinanceActions, useDashboardSummary, useExpenseList } from '../hooks/useFinance';
import { useToast } from '../contexts/ToastContext';
import { apiErrorMessage } from '../lib/api';
import { celebrateAllowanceSetup, celebrateSavingsMilestone } from '../lib/confetti';
import { SummaryCards } from '../components/dashboard/SummaryCards';
import { AllowanceSetupModal } from '../components/dashboard/AllowanceSetupModal';
import { ExpenseFormModal } from '../components/dashboard/ExpenseFormModal';
import { ExpenseList } from '../components/dashboard/ExpenseList';
import { SavingsBank } from '../components/dashboard/SavingsBank';
import { StatementReview } from '../components/dashboard/StatementReview';
import { MentorCoach } from '../components/dashboard/MentorCoach';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatINR } from '../lib/format';
import { GmailSettings } from '../components/dashboard/GmailSettings';
import { SmsSettings } from '../components/dashboard/SmsSettings';
import { SmsTransactions } from '../components/dashboard/SmsTransactions';

export default function DashboardPage(): JSX.Element {
  const toast = useToast();
  const actions = useFinanceActions();
  const { summary, isLoading: summaryLoading, isError: summaryError, refetch: refetchSummary } = useDashboardSummary();
  const {
    expenses,
    isLoading: expensesLoading,
    isError: expensesError,
    isFetching: expensesFetching,
    refetch: refetchExpenses,
  } = useExpenseList();

  const [allowanceOpen, setAllowanceOpen] = useState(false);
  const [allowancePending, setAllowancePending] = useState(false);
  const [allowanceError, setAllowanceError] = useState<string | null>(null);

  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expensePending, setExpensePending] = useState(false);
  const [expenseError, setExpenseError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [statementTotals, setStatementTotals] = useState({ spent: 0, income: 0 });

  const celebratedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!summary || !summary.active || summary.remaining === null || !summary.period) return;
    const key = `${summary.period.start}|${summary.period.end}|${summary.totalPocketMoney}`;
    const total = summary.totalPocketMoney;
    const keptHalf = total > 0 && summary.remaining >= total * 0.5;
    const spentMeaningful = total > 0 && summary.totalSpent >= total * 0.3;
    if (keptHalf && spentMeaningful && !celebratedRef.current.has(key)) {
      celebratedRef.current.add(key);
      celebrateSavingsMilestone();
    }
  }, [summary]);

  function openAllowanceModal(): void {
    setAllowanceError(null);
    setAllowanceOpen(true);
  }

  function openAddExpense(): void {
    setEditingExpense(null);
    setExpenseError(null);
    setExpenseOpen(true);
  }

  function openEditExpense(expense: Expense): void {
    setEditingExpense(expense);
    setExpenseError(null);
    setExpenseOpen(true);
  }

  async function handleSaveAllowance(input: AllowanceInput): Promise<void> {
    setAllowancePending(true);
    setAllowanceError(null);
    try {
      await actions.setAllowance(input);
      setAllowanceOpen(false);
      celebrateAllowanceSetup();
      toast.success(summary?.allowance ? 'Allowance updated.' : 'Allowance set! Your dashboard is ready.');
    } catch (error) {
      setAllowanceError(apiErrorMessage(error));
    } finally {
      setAllowancePending(false);
    }
  }

  async function handleSaveExpense(input: ExpenseInput, meta: { idempotencyKey: string }): Promise<void> {
    setExpensePending(true);
    setExpenseError(null);
    try {
      if (editingExpense) {
        await actions.updateExpense(editingExpense.id, input);
        toast.success('Expense updated.');
      } else {
        await actions.createExpense(input, { idempotencyKey: meta.idempotencyKey, source: 'manual' });
        toast.success('Expense added.');
      }
      setExpenseOpen(false);
      setEditingExpense(null);
    } catch (error) {
      setExpenseError(apiErrorMessage(error));
    } finally {
      setExpensePending(false);
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deleteTarget) return;
    setDeletePending(true);
    try {
      await actions.deleteExpense(deleteTarget.id);
      toast.success('Expense deleted. Balance recalculated.');
      setDeleteTarget(null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-eyebrow">Dashboard</p>
          <h1 className="mt-1 text-balance text-2xl font-extrabold sm:text-3xl">Your pocket money, at a glance.</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-navy-500">
            Periods and dates use Indian Standard Time (Asia/Kolkata). Every edit updates your balance immediately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={openAllowanceModal}>
            <Settings2 className="h-4 w-4" aria-hidden="true" />
            {summary?.allowance ? 'Edit allowance' : 'Set allowance'}
          </button>
          <button type="button" className="btn-primary" onClick={openAddExpense}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add expense
          </button>
        </div>
      </header>

      <SummaryCards
        summary={summary ? { ...summary, totalPocketMoney: summary.totalPocketMoney + statementTotals.income, totalSpent: summary.totalSpent + statementTotals.spent, remaining: summary.remaining === null ? null : summary.remaining + statementTotals.income - statementTotals.spent } : null}
        isLoading={summaryLoading}
        isError={summaryError}
        onRetry={() => void refetchSummary()}
        onSetupAllowance={openAllowanceModal}
      />

      <StatementReview onTotalsChange={(delta) => setStatementTotals((value) => ({ spent: value.spent + delta.spent, income: value.income + delta.income }))} />
      <GmailSettings period={summary?.period ?? null} />
      <SmsSettings />
      <SmsTransactions />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <MentorCoach summary={summary} expenses={expenses} />
        <SavingsBank />
      </div>

      <ExpenseList
          expenses={expenses}
          isLoading={expensesLoading}
          isError={expensesError}
          isFetching={expensesFetching}
          onRetry={() => void refetchExpenses()}
          onEdit={openEditExpense}
          onDelete={setDeleteTarget}
          onAdd={openAddExpense}
        />

      <AllowanceSetupModal
        open={allowanceOpen}
        onClose={() => {
          if (!allowancePending) setAllowanceOpen(false);
        }}
        current={summary?.allowance ?? null}
        pending={allowancePending}
        serverError={allowanceError}
        onSubmit={handleSaveAllowance}
      />

      <ExpenseFormModal
        open={expenseOpen}
        onClose={() => {
          if (expensePending) return;
          setExpenseOpen(false);
          setEditingExpense(null);
          setExpenseError(null);
        }}
        title={editingExpense ? 'Edit expense' : 'Add an expense'}
        description={
          editingExpense
            ? 'Fix anything that looks off. Your dashboard balance updates as soon as you save.'
            : 'Prefer a form over chat? Add the details here and they will show up in your dashboard instantly.'
        }
        submitLabel={editingExpense ? 'Save changes' : 'Add expense'}
        initial={editingExpense}
        pending={expensePending}
        serverError={expenseError}
        onSubmit={handleSaveExpense}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this expense?"
        description={
          deleteTarget
            ? `Delete “${deleteTarget.description}” (${formatINR(deleteTarget.amount)})? This removes it from your history and recalculates your remaining balance. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete expense"
        pending={deletePending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deletePending) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
