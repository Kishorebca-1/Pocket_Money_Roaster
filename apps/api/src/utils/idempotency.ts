interface StoredEntry {
  expiresAt: number;
  value?: unknown;
  pending?: Promise<unknown>;
}

export interface IdempotentResult<T> {
  value: T;
  duplicate: boolean;
}

/**
 * In-process idempotency guard. Concurrent or repeated requests with the same scope + key
 * share one execution and receive the same result. Suitable for a single API instance;
 * swap for a shared store (e.g. Redis/Postgres) when horizontally scaling.
 */
export class IdempotencyStore {
  private readonly entries = new Map<string, StoredEntry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs: number, maxEntries = 5000) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  private prune(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now && !entry.pending) this.entries.delete(key);
    }
    if (this.entries.size > this.maxEntries) {
      const overflow = this.entries.size - this.maxEntries;
      let removed = 0;
      for (const [key, entry] of this.entries) {
        if (removed >= overflow) break;
        if (!entry.pending && entry.expiresAt <= now) {
          this.entries.delete(key);
          removed += 1;
        }
      }
    }
  }

  async run<T>(scope: string, key: string, task: () => Promise<T>): Promise<IdempotentResult<T>> {
    const now = Date.now();
    this.prune(now);
    const storageKey = `${scope}:${key}`;
    const existing = this.entries.get(storageKey);

    if (existing) {
      if (existing.pending) {
        const value = (await existing.pending) as T;
        return { value, duplicate: true };
      }
      if (existing.expiresAt > now) {
        return { value: existing.value as T, duplicate: true };
      }
      this.entries.delete(storageKey);
    }

    const pending = task();
    const entry: StoredEntry = { expiresAt: now + this.ttlMs, pending };
    this.entries.set(storageKey, entry);

    try {
      const value = await pending;
      entry.pending = undefined;
      entry.value = value;
      entry.expiresAt = Date.now() + this.ttlMs;
      return { value, duplicate: false };
    } catch (error) {
      this.entries.delete(storageKey);
      throw error;
    }
  }

  clear(): void {
    this.entries.clear();
  }
}
