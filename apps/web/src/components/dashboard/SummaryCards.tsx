import { ArrowUpRight, PiggyBank, TrendingDown, Wallet } from 'lucide-react';
import type { DashboardSummary } from '@pocket-roast/shared';
import { formatINR, formatPeriodLabel } from '../../lib/format';

interface SummaryCardsProps {
  summary: DashboardSummary | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSetupAllowance: () => void;
}

function CardSkeleton(): JSX.Element {
  return (
    <div className="card p-5 sm:p-6" aria-hidden="true">
      <div className="flex items-center justify-between">
        <div className="skeleton h-10 w-10 rounded-2xl" />
        <div className="skeleton h-5 w-16" />
      </div>
      <div className="skeleton mt-5 h-4 w-28" />
      <div className="skeleton mt-2 h-8 w-36" />
      <div className="skeleton mt-3 h-3 w-40" />
    </div>
  );
}

export function SummaryCards({ summary, isLoading, isError, onRetry, onSetupAllowance }: SummaryCardsProps): JSX.Element {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-3" aria-label="Loading summary" role="status">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <div className="card flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between" role="alert">
        <div>
          <h2 className="font-display text-base font-bold">We could not load your dashboard.</h2>
          <p className="mt-1 text-sm text-navy-500">Check your connection and try again.</p>
        </div>
        <button type="button" className="btn-primary" onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  const hasNumbers = summary.configured && summary.active && summary.remaining !== null;
  const remaining = summary.remaining;
  const overBudget = remaining !== null && remaining < 0;
  const percentLeft =
    hasNumbers && summary.totalPocketMoney > 0 && remaining !== null
      ? Math.max(0, Math.round((remaining / summary.totalPocketMoney) * 100))
      : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <article className="card relative overflow-hidden p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-royal-50 text-royal-600">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="chip">{summary.today === summary.period?.start && summary.allowance?.periodType === 'daily' ? 'Today' : 'Pocket money'}</span>
          </div>
          <p className="mt-5 text-sm font-medium text-navy-500">Total Pocket Money</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-navy">
            {hasNumbers ? formatINR(summary.totalPocketMoney) : '—'}
          </p>
          <p className="mt-2 text-xs text-navy-400">
            {summary.configured && summary.active
              ? formatPeriodLabel(summary.period)
              : summary.configured
                ? 'No active period for today'
                : 'No allowance configured yet'}
          </p>
        </article>

        <article className="card relative overflow-hidden p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sun-50 text-sun-600">
              <TrendingDown className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="chip">{summary.expenseCountInPeriod} {summary.expenseCountInPeriod === 1 ? 'expense' : 'expenses'}</span>
          </div>
          <p className="mt-5 text-sm font-medium text-navy-500">Total Spent</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-tight text-navy">
            {hasNumbers ? formatINR(summary.totalSpent) : '—'}
          </p>
          <p className="mt-2 text-xs text-navy-400">
            {summary.active ? 'Spent during the current period' : 'Waiting for an active allowance period'}
          </p>
        </article>

        <article
          className={`card relative overflow-hidden p-5 sm:p-6 ${
            overBudget ? 'border-red-200 bg-gradient-to-br from-white to-red-50/70' : 'bg-gradient-to-br from-white to-royal-50/70'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`grid h-10 w-10 place-items-center rounded-2xl ${overBudget ? 'bg-red-100 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
              <PiggyBank className="h-5 w-5" aria-hidden="true" />
            </span>
            {hasNumbers && percentLeft !== null && !overBudget ? <span className="chip-success">{percentLeft}% left</span> : null}
            {overBudget ? <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">Over budget</span> : null}
          </div>
          <p className="mt-5 text-sm font-medium text-navy-500">Remaining Balance</p>
          <p className={`mt-1 font-display text-3xl font-extrabold tracking-tight ${overBudget ? 'text-red-700' : 'text-navy'}`}>
            {remaining === null ? '—' : formatINR(remaining)}
          </p>
          <p className="mt-2 text-xs text-navy-400">
            {remaining === null
              ? summary.configured
                ? 'Your custom period is not active today'
                : 'Set your pocket money to see what is left'
              : overBudget
                ? `You are over budget by ${formatINR(Math.abs(remaining))}`
                : 'Available for the rest of this period'}
          </p>
        </article>
      </div>

      {!summary.configured || !summary.active ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-royal-100 bg-royal-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-navy-600">
            {summary.configured
              ? 'Your custom allowance period is not active today. Update the dates or switch to daily, weekly or monthly.'
              : 'Add your pocket money to unlock balance tracking and savings milestones.'}
          </p>
          <button type="button" className="btn-primary shrink-0" onClick={onSetupAllowance}>
            {summary.configured ? 'Update allowance' : 'Set up allowance'}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
