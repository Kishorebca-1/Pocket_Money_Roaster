import { IST_TIMEZONE } from '../constants/index.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseIsoToUtc(date: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcToIso(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Returns the calendar date (YYYY-MM-DD) for the given instant in Asia/Kolkata. */
export function todayInIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(date: string, days: number): string {
  const dt = parseIsoToUtc(date);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUtcToIso(dt);
}

/** Weekday index with Monday = 0 ... Sunday = 6. */
export function weekdayIndexMondayFirst(date: string): number {
  const day = parseIsoToUtc(date).getUTCDay();
  return (day + 6) % 7;
}

export function startOfWeekMonday(date: string): string {
  return addDays(date, -weekdayIndexMondayFirst(date));
}

export function endOfWeekSunday(date: string): string {
  return addDays(startOfWeekMonday(date), 6);
}

export function startOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return `${y}-${String(m).padStart(2, '0')}-01`;
}

export function endOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export function isDateWithin(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
