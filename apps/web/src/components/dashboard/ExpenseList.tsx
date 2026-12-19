import { Link } from 'react-router-dom';
import { AlertCircle, MessageCircle, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import type { Expense } from '@pocket-roast/shared';
import { CategoryBadge, CategoryIcon, CATEGORY_COLOR_MAP } from '../ui/CategoryBadge';
import { formatExpenseDate, formatINR } from '../../lib/format';

interface ExpenseListProps {
  expenses: Expense[];
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  onRetry: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
  onAdd: () => void;
}

function RowSkeleton(): JSX.Element {
  return (
    <li className="flex items-center gap-3 px-4 py-4 sm:px-5" aria-hidden="true">
      <div className="skeleton h-10 w-10 shrink-0 rounded-xl" />
      <div className="flex-1">
        <div className="skeleton h-4 w-36" />
        <div className="skeleton mt-2 h-3 w-24" />
      </div>
      <div className="skeleton h-5 w-16" />
    </li>
  );
}

export function ExpenseList({
  expenses,
  isLoading,
  isError,
  isFetching,
  onRetry,
  onEdit,
  onDelete,
  onAdd,
}: ExpenseListProps): JSX.Element {
  return (
    <section className="card overflow-hidden" aria-labelledby="expense-history-heading">
      <div className="flex items-center justify-between gap-3 border-b border-navy-100 px-4 py-4 sm:px-5">
        <div>
          <h2 id="expense-history-heading" className="font-display text-base font-bold text-navy">
            Expense history
          </h2>
          <p className="mt-0.5 text-xs text-navy-500">Newest first · edit or delete anytime</p>
        </div>
        <div className="flex items-center gap-2">
          {isFetching && !isLoading ? <span className="text-[11px] font-medium text-navy-400">Refreshing…</span> : null}
          <span className="chip">{expenses.length} {expenses.length === 1 ? 'record' : 'records'}</span>
        </div>
      </div>

      {isLoading ? (
        <ul className="divide-y divide-navy-100" aria-label="Loading expenses" role="status">
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </ul>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 px-5 py-10 text-center" role="alert">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-red-50 text-red-600">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-navy">Could not load your expenses</h3>
            <p className="mt-1 text-sm text-navy-500">Check your connection and try again.</p>
          </div>
          <button type="button" className="btn-primary btn-sm" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : expenses.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-royal-50 text-royal-600">
            <ReceiptText className="h-6 w-6" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-display text-lg font-extrabold text-navy">No expenses yet</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-navy-500">
            Tell Pocket Roast AI what you spent in chat, or add your first expense manually. Clear expenses are saved
            automatically.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Link to="/chat" className="btn-primary">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Roast an expense in chat
            </Link>
            <button type="button" className="btn-secondary" onClick={onAdd}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add manually
            </button>
          </div>
        </div>
      ) : (
        <ul className="thin-scrollbar max-h-[420px] divide-y divide-navy-100 overflow-y-auto">
          {expenses.map((expense) => (
            <li key={expense.id} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-navy-50/40 sm:px-5">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${CATEGORY_COLOR_MAP[expense.category]}`}>
                <CategoryIcon category={expense.category} className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-navy" title={expense.description}>
                  {expense.description}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <CategoryBadge category={expense.category} />
                  <span className="text-xs text-navy-400">{formatExpenseDate(expense.date)}</span>
                  {expense.source === 'chat' ? <span className="text-[10px] font-semibold uppercase tracking-wider text-royal-500">via chat</span> : null}
                  {expense.source === 'import' ? <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600">imported</span> : null}
                </div>
              </div>
              <div className="flex items-center gap-0.5 sm:gap-1.5">
                <p className="mr-1 whitespace-nowrap font-display text-base font-extrabold text-navy">{formatINR(expense.amount)}</p>
                <button
                  type="button"
                  onClick={() => onEdit(expense)}
                  className="rounded-lg p-2 text-navy-400 transition hover:bg-royal-50 hover:text-royal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400"
                  aria-label={`Edit ${expense.description}`}
                  title="Edit expense"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(expense)}
                  className="rounded-lg p-2 text-navy-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                  aria-label={`Delete ${expense.description}`}
                  title="Delete expense"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
