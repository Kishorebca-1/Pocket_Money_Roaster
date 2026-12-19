import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GUEST_STORAGE_KEY,
  GUEST_STORAGE_VERSION,
  computeDashboardSummary,
  type ExpenseInput,
} from '@pocket-roast/shared';
import {
  __resetGuestStoreForTests,
  getGuestSnapshot,
  guestClearData,
  guestCreateExpense,
  guestDeleteExpense,
  guestHasData,
  guestSetAllowance,
  guestUpdateExpense,
  sortExpenses,
  subscribeGuestData,
} from '../lib/guestStore';

const momos: ExpenseInput = { amount: 100, description: 'Momos', category: 'Food', date: '2026-12-19' };
const bus: ExpenseInput = { amount: 30, description: 'Bus', category: 'Transport', date: '2026-12-18' };

describe('guest storage (versioned localStorage)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    __resetGuestStoreForTests();
  });

  it('starts empty and persists created expenses under the versioned key', () => {
    expect(getGuestSnapshot().expenses).toHaveLength(0);
    expect(guestHasData()).toBe(false);

    const created = guestCreateExpense(momos, { source: 'chat' });
    expect(created).toMatchObject({ amount: 100, description: 'Momos', category: 'Food', userId: null, source: 'chat' });
    expect(created.id).toMatch(/^guest-/);

    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const stored = JSON.parse(raw!) as { version: number; expenses: unknown[] };
    expect(stored.version).toBe(GUEST_STORAGE_VERSION);
    expect(stored.expenses).toHaveLength(1);
    expect(guestHasData()).toBe(true);
  });

  it('is idempotent when the same id is created twice and notifies subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeGuestData(listener);

    const first = guestCreateExpense(momos, { id: 'guest-fixed-id' });
    const second = guestCreateExpense(momos, { id: 'guest-fixed-id' });
    expect(second.id).toBe(first.id);
    expect(getGuestSnapshot().expenses).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    guestCreateExpense(bus);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('updates and deletes expenses', () => {
    const created = guestCreateExpense(momos);
    const updated = guestUpdateExpense(created.id, { amount: 80, description: 'Momo plate', category: 'Snacks' });
    expect(updated).toMatchObject({ amount: 80, description: 'Momo plate', category: 'Snacks' });
    expect(getGuestSnapshot().expenses[0]).toMatchObject({ amount: 80, description: 'Momo plate' });

    guestDeleteExpense(created.id);
    expect(getGuestSnapshot().expenses).toHaveLength(0);
    expect(() => guestDeleteExpense(created.id)).toThrow(/no longer exists/i);
    expect(() => guestUpdateExpense('missing', { amount: 1 })).toThrow(/no longer exists/i);
  });

  it('sorts history newest first without mutating the source array', () => {
    const older = guestCreateExpense({ ...bus, date: '2026-12-10' });
    const newer = guestCreateExpense({ ...momos, date: '2026-12-19' });
    const unsorted = [older, newer];
    const sorted = sortExpenses(unsorted);
    expect(sorted[0]!.id).toBe(newer.id);
    expect(sorted[1]!.id).toBe(older.id);
    expect(unsorted[0]!.id).toBe(older.id);
    expect(unsorted[1]!.id).toBe(newer.id);
  });

  it('stores a validated allowance and feeds dashboard calculations', () => {
    const allowance = guestSetAllowance({ amount: 1000, periodType: 'daily' });
    expect(allowance).toMatchObject({ amount: 1000, periodType: 'daily', startDate: null, endDate: null, userId: null });
    guestCreateExpense({ ...momos, amount: 250 });
    const data = getGuestSnapshot();
    const summary = computeDashboardSummary(data.allowance, data.expenses, new Date('2026-12-19T06:30:00Z'));
    expect(summary.configured).toBe(true);
    expect(summary.totalPocketMoney).toBe(1000);
    expect(summary.totalSpent).toBe(250);
    expect(summary.remaining).toBe(750);

    const custom = guestSetAllowance({ amount: 500, periodType: 'custom', startDate: '2026-12-01', endDate: '2026-12-15' });
    expect(custom.startDate).toBe('2026-12-01');
    expect(custom.id).toBe(allowance.id);
    expect(() => guestSetAllowance({ amount: 500, periodType: 'custom', startDate: '2026-12-01' } as never)).toThrow();
  });

  it('clears data and falls back to empty on corrupt or mismatched storage', () => {
    guestCreateExpense(momos);
    guestSetAllowance({ amount: 300, periodType: 'weekly' });
    guestClearData();
    expect(getGuestSnapshot().expenses).toHaveLength(0);
    expect(getGuestSnapshot().allowance).toBeNull();
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBeNull();

    window.localStorage.setItem(GUEST_STORAGE_KEY, '{not-json');
    expect(getGuestSnapshot().expenses).toHaveLength(0);

    __resetGuestStoreForTests();
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ version: 99, expenses: [], allowance: null, updatedAt: 'x' }));
    expect(getGuestSnapshot().expenses).toHaveLength(0);
  });

  it('surfaces a helpful error and keeps state intact when browser storage is blocked', () => {
    guestCreateExpense(momos);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => guestCreateExpense(bus)).toThrow(/could not save your guest data/i);
    spy.mockRestore();
    expect(getGuestSnapshot().expenses).toHaveLength(1);
  });
});
