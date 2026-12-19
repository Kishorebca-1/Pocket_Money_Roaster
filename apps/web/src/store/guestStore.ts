import {
  GUEST_STORAGE_KEY,
  GUEST_STORAGE_VERSION,
  allowanceInputSchema,
  emptyGuestData,
  guestDataSchema,
  type Allowance,
  type AllowanceInput,
  type Expense,
  type ExpenseInput,
  type ExpenseSource,
  type ExpenseUpdateInput,
  type GuestData,
} from '@pocket-roast/shared';

const listeners = new Set<() => void>();

const EMPTY_DATA: GuestData = Object.freeze({
  version: GUEST_STORAGE_VERSION,
  expenses: Object.freeze([]) as unknown as Expense[],
  allowance: null,
  savingsBalance: 0,
  updatedAt: '1970-01-01T00:00:00.000Z',
});

let cachedRaw: string | null | undefined;
let cachedData: GuestData = EMPTY_DATA;

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function safeReadRaw(): string | null {
  if (!hasStorage()) return null;
  try {
    return window.localStorage.getItem(GUEST_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseGuestData(raw: string | null): GuestData {
  if (!raw) return EMPTY_DATA;
  try {
    const parsed = guestDataSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return EMPTY_DATA;
    return parsed.data;
  } catch {
    return EMPTY_DATA;
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

function persist(next: GuestData): GuestData {
  const serialized = JSON.stringify(next);
  try {
    if (hasStorage()) window.localStorage.setItem(GUEST_STORAGE_KEY, serialized);
  } catch {
    throw new Error('This browser could not save your guest data (storage is full or blocked). Try clearing space or sign in to save to your account.');
  }
  cachedRaw = serialized;
  cachedData = next;
  emit();
  return next;
}

function mutate(updater: (current: GuestData) => GuestData): GuestData {
  const current = getGuestSnapshot();
  const next = updater(current);
  return persist({ ...next, version: GUEST_STORAGE_VERSION, updatedAt: new Date().toISOString() });
}

function newId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${randomPart}`;
}

/** Stable snapshot for useSyncExternalStore. Re-reads localStorage if another tab changed it. */
export function getGuestSnapshot(): GuestData {
  const raw = safeReadRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedData = parseGuestData(raw);
  }
  return cachedData;
}

export function subscribeGuestData(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key === GUEST_STORAGE_KEY) {
    cachedRaw = undefined;
    emit();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', handleStorageEvent);
}

export function sortExpenses(expenses: Expense[]): Expense[] {
  return expenses
    .slice()
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
}

export function guestCreateExpense(
  input: ExpenseInput,
  options: { id?: string; source?: ExpenseSource; createdAt?: string } = {},
): Expense {
  const now = options.createdAt ?? new Date().toISOString();
  const existing = options.id ? getGuestSnapshot().expenses.find((expense) => expense.id === options.id) : undefined;
  if (existing) return existing;

  const expense: Expense = {
    id: options.id ?? newId('guest'),
    userId: null,
    amount: input.amount,
    description: input.description,
    category: input.category,
    date: input.date,
    source: options.source ?? 'manual',
    createdAt: now,
    updatedAt: now,
  };

  mutate((current) => ({ ...current, expenses: [expense, ...current.expenses] }));
  return expense;
}

export function guestUpdateExpense(id: string, patch: ExpenseUpdateInput): Expense {
  const existing = getGuestSnapshot().expenses.find((expense) => expense.id === id);
  if (!existing) throw new Error('That expense no longer exists on this device.');
  const updated: Expense = {
    ...existing,
    amount: patch.amount ?? existing.amount,
    description: patch.description ?? existing.description,
    category: patch.category ?? existing.category,
    date: patch.date ?? existing.date,
    updatedAt: new Date().toISOString(),
  };
  mutate((current) => ({
    ...current,
    expenses: current.expenses.map((expense) => (expense.id === id ? updated : expense)),
  }));
  return updated;
}

export function guestDeleteExpense(id: string): void {
  const exists = getGuestSnapshot().expenses.some((expense) => expense.id === id);
  if (!exists) throw new Error('That expense no longer exists on this device.');
  mutate((current) => ({ ...current, expenses: current.expenses.filter((expense) => expense.id !== id) }));
}

export function guestSetAllowance(input: AllowanceInput): Allowance {
  const parsed = allowanceInputSchema.parse(input);
  const current = getGuestSnapshot();
  const now = new Date().toISOString();
  const allowance: Allowance = {
    id: current.allowance?.id ?? newId('guest-allowance'),
    userId: null,
    amount: parsed.amount,
    periodType: parsed.periodType,
    startDate: parsed.startDate,
    endDate: parsed.endDate,
    createdAt: current.allowance?.createdAt ?? now,
    updatedAt: now,
  };
  mutate((state) => ({ ...state, allowance }));
  return allowance;
}

export function guestChangeSavings(amount: number, action: 'deposit' | 'withdraw'): number {
  const current = getGuestSnapshot().savingsBalance;
  if (action === 'withdraw' && amount > current) throw new Error('You cannot withdraw more than your saved balance.');
  const nextBalance = Math.round((current + (action === 'deposit' ? amount : -amount)) * 100) / 100;
  mutate((state) => ({ ...state, savingsBalance: nextBalance }));
  return nextBalance;
}

export function guestClearData(): void {
  try {
    if (hasStorage()) window.localStorage.removeItem(GUEST_STORAGE_KEY);
    cachedRaw = null;
    cachedData = EMPTY_DATA;
    emit();
  } catch {
    cachedRaw = null;
    cachedData = EMPTY_DATA;
    emit();
  }
}

export function guestHasData(data: GuestData = getGuestSnapshot()): boolean {
  return data.expenses.length > 0 || data.allowance !== null;
}

/** Test helper: clears cache and listeners state without touching unrelated tests. */
export function __resetGuestStoreForTests(): void {
  guestClearData();
  listeners.clear();
}

export { EMPTY_DATA, emptyGuestData };
