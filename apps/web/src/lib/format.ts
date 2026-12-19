import { roundCurrency } from '@pocket-roast/shared';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export function formatINR(amount: number): string {
  return inrFormatter.format(roundCurrency(amount));
}

export function formatNumber(amount: number): string {
  return numberFormatter.format(roundCurrency(amount));
}

/** Formats YYYY-MM-DD without timezone drift by treating it as a local calendar date. */
export function formatExpenseDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date);
}

export function formatPeriodLabel(period: { start: string; end: string } | null): string {
  if (!period) return 'No active period';
  if (period.start === period.end) return formatExpenseDate(period.start);
  return `${formatExpenseDate(period.start)} – ${formatExpenseDate(period.end)}`;
}

export function formatTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function todayLocalIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function initialsFromEmail(email: string): string {
  const name = email.split('@')[0] ?? email;
  return name.slice(0, 2).toUpperCase();
}
