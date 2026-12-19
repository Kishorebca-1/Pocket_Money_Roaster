import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { addDays, todayInIST } from '@pocket-roast/shared';
import { authHeader, createTestContext } from './helpers.js';

const today = todayInIST();
const yesterday = addDays(today, -1);

const sampleExpense = {
  amount: 120,
  description: 'Canteen lunch',
  category: 'Food',
  date: today,
};

describe('authentication boundaries', () => {
  it('rejects unauthenticated access to protected resources', async () => {
    const { app } = createTestContext();
    for (const [method, path] of [
      ['get', '/api/expenses'],
      ['post', '/api/expenses'],
      ['get', '/api/allowance'],
      ['put', '/api/allowance'],
      ['get', '/api/dashboard/summary'],
      ['post', '/api/expenses/import'],
    ] as const) {
      const res = await (request(app) as never as Record<string, (p: string) => request.Test>)[method](path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects invalid bearer tokens so clients can refresh sessions', async () => {
    const { app } = createTestContext();
    const res = await request(app).get('/api/expenses').set('Authorization', 'Bearer not-a-valid-token').expect(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');

    const wrongScheme = await request(app).get('/api/expenses').set('Authorization', 'Basic abc').expect(401);
    expect(wrongScheme.body.error.code).toBe('UNAUTHORIZED');
  });

  it('allows guest AI requests without any token but never exposes user data', async () => {
    const { app } = createTestContext();
    const res = await request(app).post('/api/ai/expense').send({ message: 'I spent 50 on tea' }).expect(200);
    expect(res.body.saved).toBe(false);
    expect(res.body.expense).toBeNull();
  });

  it('returns AUTH_NOT_CONFIGURED when a token is sent while Supabase env is missing', async () => {
    const { app } = createTestContext({ config: { supabaseUrl: null, supabasePublishableKey: null } });
    const res = await request(app).get('/api/expenses').set(authHeader()).expect(503);
    expect(res.body.error.code).toBe('AUTH_NOT_CONFIGURED');
    // Guest AI still works because no auth header is needed.
    await request(app).post('/api/ai/expense').send({ message: 'I spent 50 on tea' }).expect(200);
  });
});

describe('expense CRUD', () => {
  it('creates, lists, updates and deletes an expense', async () => {
    const { app } = createTestContext();
    const created = await request(app).post('/api/expenses').set(authHeader()).send(sampleExpense).expect(201);
    expect(created.body.expense).toMatchObject({
      amount: 120,
      description: 'Canteen lunch',
      category: 'Food',
      date: today,
      source: 'manual',
      userId: 'user-1',
    });
    const id = created.body.expense.id as string;

    const list = await request(app).get('/api/expenses').set(authHeader()).expect(200);
    expect(list.body.expenses).toHaveLength(1);

    const patched = await request(app)
      .patch(`/api/expenses/${id}`)
      .set(authHeader())
      .send({ amount: 95.5, description: 'Canteen roll', category: 'Snacks', date: yesterday })
      .expect(200);
    expect(patched.body.expense).toMatchObject({ amount: 95.5, description: 'Canteen roll', category: 'Snacks', date: yesterday });

    const removed = await request(app).delete(`/api/expenses/${id}`).set(authHeader()).expect(200);
    expect(removed.body).toEqual({ deleted: true, id });

    const empty = await request(app).get('/api/expenses').set(authHeader()).expect(200);
    expect(empty.body.expenses).toHaveLength(0);

    const again = await request(app).delete(`/api/expenses/${id}`).set(authHeader()).expect(404);
    expect(again.body.error.code).toBe('NOT_FOUND');
  });

  it('validates create and update payloads', async () => {
    const { app } = createTestContext();
    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, amount: 0 }).expect(400);
    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, date: '2026-02-31' }).expect(400);
    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, category: 'Gold' }).expect(400);

    const created = await request(app).post('/api/expenses').set(authHeader()).send(sampleExpense).expect(201);
    const id = created.body.expense.id as string;
    const emptyPatch = await request(app).patch(`/api/expenses/${id}`).set(authHeader()).send({}).expect(400);
    expect(emptyPatch.body.error.code).toBe('VALIDATION_ERROR');
    await request(app).patch(`/api/expenses/${id}`).set(authHeader()).send({ amount: -5 }).expect(400);
    await request(app).patch('/api/expenses/does-not-exist').set(authHeader()).send({ amount: 5 }).expect(404);
  });

  it('does not let one user read or mutate another user\'s expenses (RLS behaviour)', async () => {
    const { app, backend } = createTestContext();
    const created = await request(app).post('/api/expenses').set(authHeader('user-1')).send(sampleExpense).expect(201);
    const id = created.body.expense.id as string;

    const list = await request(app).get('/api/expenses').set(authHeader('user-2')).expect(200);
    expect(list.body.expenses).toHaveLength(0);

    await request(app).patch(`/api/expenses/${id}`).set(authHeader('user-2')).send({ amount: 1 }).expect(404);
    await request(app).delete(`/api/expenses/${id}`).set(authHeader('user-2')).expect(404);

    // Direct repository scoping is enforced too (mirrors RLS).
    const otherStore = backend.createStoreForUser('user-2');
    expect(await otherStore.expenses.get('user-2', id)).toBeNull();
    expect(await otherStore.expenses.update('user-2', id, { amount: 1 })).toBeNull();
    expect(await otherStore.expenses.remove('user-2', id)).toBe(false);

    const stillThere = await request(app).get('/api/expenses').set(authHeader('user-1')).expect(200);
    expect(stillThere.body.expenses).toHaveLength(1);
    expect(stillThere.body.expenses[0].amount).toBe(120);
  });

  it('prevents duplicate manual expenses with the same Idempotency-Key', async () => {
    const { app } = createTestContext();
    const key = 'manual-expense-key-01';
    const first = await request(app).post('/api/expenses').set(authHeader()).set('Idempotency-Key', key).send(sampleExpense).expect(201);
    const second = await request(app).post('/api/expenses').set(authHeader()).set('Idempotency-Key', key).send(sampleExpense).expect(201);
    expect(first.body.duplicate).toBe(false);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.expense.id).toBe(first.body.expense.id);

    const otherUser = await request(app).post('/api/expenses').set(authHeader('user-2')).set('Idempotency-Key', key).send(sampleExpense).expect(201);
    expect(otherUser.body.duplicate).toBe(false);

    const invalid = await request(app).post('/api/expenses').set(authHeader()).set('Idempotency-Key', 'bad key!').send(sampleExpense).expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const list = await request(app).get('/api/expenses').set(authHeader()).expect(200);
    expect(list.body.expenses).toHaveLength(1);
  });
});

describe('allowance and dashboard', () => {
  it('handles unconfigured allowances gracefully', async () => {
    const { app } = createTestContext();
    const allowance = await request(app).get('/api/allowance').set(authHeader()).expect(200);
    expect(allowance.body.allowance).toBeNull();

    const summary = await request(app).get('/api/dashboard/summary').set(authHeader()).expect(200);
    expect(summary.body).toMatchObject({
      configured: false,
      active: false,
      totalPocketMoney: 0,
      totalSpent: 0,
      remaining: null,
      expenseCountInPeriod: 0,
      currency: 'INR',
      today,
    });
  });

  it('computes allowance, spent and remaining for an active custom range', async () => {
    const { app } = createTestContext();
    await request(app)
      .put('/api/allowance')
      .set(authHeader())
      .send({ amount: 1000, periodType: 'custom', startDate: addDays(today, -5), endDate: addDays(today, 5) })
      .expect(200);

    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, amount: 300, date: today }).expect(201);
    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, amount: 200, date: yesterday }).expect(201);
    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, amount: 999, date: addDays(today, 20) }).expect(201);
    await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, amount: 888, date: addDays(today, -20) }).expect(201);

    const summary = await request(app).get('/api/dashboard/summary').set(authHeader()).expect(200);
    expect(summary.body).toMatchObject({
      configured: true,
      active: true,
      totalPocketMoney: 1000,
      totalSpent: 500,
      remaining: 500,
      expenseCountInPeriod: 2,
      totalExpensesCount: 4,
      period: { start: addDays(today, -5), end: addDays(today, 5), active: true },
    });

    const allowance = await request(app).get('/api/allowance').set(authHeader()).expect(200);
    expect(allowance.body.allowance).toMatchObject({ amount: 1000, periodType: 'custom', startDate: addDays(today, -5), endDate: addDays(today, 5) });
  });

  it('updates the dashboard immediately after editing and deleting an expense', async () => {
    const { app } = createTestContext();
    await request(app).put('/api/allowance').set(authHeader()).send({ amount: 500, periodType: 'daily' }).expect(200);
    const created = await request(app).post('/api/expenses').set(authHeader()).send({ ...sampleExpense, amount: 100 }).expect(201);
    const id = created.body.expense.id as string;

    let summary = await request(app).get('/api/dashboard/summary').set(authHeader()).expect(200);
    expect(summary.body).toMatchObject({ totalPocketMoney: 500, totalSpent: 100, remaining: 400, active: true });

    await request(app).patch(`/api/expenses/${id}`).set(authHeader()).send({ amount: 700 }).expect(200);
    summary = await request(app).get('/api/dashboard/summary').set(authHeader()).expect(200);
    expect(summary.body).toMatchObject({ totalSpent: 700, remaining: -200 });

    await request(app).put('/api/allowance').set(authHeader()).send({ amount: 600, periodType: 'daily' }).expect(200);
    await request(app).delete(`/api/expenses/${id}`).set(authHeader()).expect(200);
    summary = await request(app).get('/api/dashboard/summary').set(authHeader()).expect(200);
    expect(summary.body).toMatchObject({ totalPocketMoney: 600, totalSpent: 0, remaining: 600, expenseCountInPeriod: 0 });
  });

  it('validates allowance payloads and handles inactive custom periods', async () => {
    const { app } = createTestContext();
    await request(app).put('/api/allowance').set(authHeader()).send({ amount: 500, periodType: 'custom', startDate: today }).expect(400);
    await request(app)
      .put('/api/allowance')
      .set(authHeader())
      .send({ amount: 500, periodType: 'custom', startDate: addDays(today, 1), endDate: addDays(today, -1) })
      .expect(400);
    await request(app).put('/api/allowance').set(authHeader()).send({ amount: 0, periodType: 'weekly' }).expect(400);
    await request(app).put('/api/allowance').set(authHeader()).send({ amount: 500, periodType: 'weekly', startDate: today }).expect(400);

    await request(app)
      .put('/api/allowance')
      .set(authHeader())
      .send({ amount: 500, periodType: 'custom', startDate: addDays(today, 3), endDate: addDays(today, 10) })
      .expect(200);
    await request(app).post('/api/expenses').set(authHeader()).send(sampleExpense).expect(201);
    const summary = await request(app).get('/api/dashboard/summary').set(authHeader()).expect(200);
    expect(summary.body).toMatchObject({ configured: true, active: false, totalSpent: 0, remaining: null, totalExpensesCount: 1, expenseCountInPeriod: 0 });
  });

  it('keeps each user\'s allowance and summary isolated', async () => {
    const { app } = createTestContext();
    await request(app).put('/api/allowance').set(authHeader('user-1')).send({ amount: 900, periodType: 'monthly' }).expect(200);
    await request(app).post('/api/expenses').set(authHeader('user-1')).send({ ...sampleExpense, amount: 100 }).expect(201);

    const otherAllowance = await request(app).get('/api/allowance').set(authHeader('user-2')).expect(200);
    expect(otherAllowance.body.allowance).toBeNull();
    const otherSummary = await request(app).get('/api/dashboard/summary').set(authHeader('user-2')).expect(200);
    expect(otherSummary.body).toMatchObject({ configured: false, remaining: null, totalSpent: 0 });
  });
});

describe('guest data import', () => {
  const payload = {
    expenses: [
      { amount: 100, description: 'Momos', category: 'Food', date: today },
      { amount: 30, description: 'Bus', category: 'Transport', date: yesterday },
    ],
    allowance: { amount: 1000, periodType: 'monthly' },
  };

  it('imports guest expenses and allowance exactly once', async () => {
    const { app } = createTestContext();
    const first = await request(app).post('/api/expenses/import').set(authHeader()).send(payload).expect(201);
    expect(first.body.result).toMatchObject({ imported: 2, skipped: 0, allowanceImported: true });
    expect(first.body.result.expenses).toHaveLength(2);

    const second = await request(app).post('/api/expenses/import').set(authHeader()).send(payload).expect(201);
    expect(second.body.result).toMatchObject({ imported: 0, skipped: 2, allowanceImported: true });

    const list = await request(app).get('/api/expenses').set(authHeader()).expect(200);
    expect(list.body.expenses).toHaveLength(2);
    expect(list.body.expenses.every((e: { source: string }) => e.source === 'import')).toBe(true);

    const allowance = await request(app).get('/api/allowance').set(authHeader()).expect(200);
    expect(allowance.body.allowance.amount).toBe(1000);

    const otherList = await request(app).get('/api/expenses').set(authHeader('user-2')).expect(200);
    expect(otherList.body.expenses).toHaveLength(0);
  });

  it('validates import payloads', async () => {
    const { app } = createTestContext();
    await request(app)
      .post('/api/expenses/import')
      .set(authHeader())
      .send({ expenses: [{ amount: -1, description: '', category: 'Nope', date: 'bad' }] })
      .expect(400);
  });
});

describe('API error handling and security middleware', () => {
  it('returns safe 404 and malformed JSON errors with request ids', async () => {
    const { app } = createTestContext();
    const missing = await request(app).get('/api/does-not-exist').expect(404);
    expect(missing.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(missing.body.error.requestId).toBeTruthy();
    expect(missing.headers['x-request-id']).toBe(missing.body.error.requestId);

    const malformed = await request(app)
      .post('/api/ai/expense')
      .set('Content-Type', 'application/json')
      .send('{"message": ')
      .expect(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');
  });

  it('enforces the CORS allow-list and sets security headers', async () => {
    const { app } = createTestContext();
    const blocked = await request(app).get('/api/health').set('Origin', 'https://evil.example').expect(403);
    expect(blocked.body.error.code).toBe('CORS_NOT_ALLOWED');

    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:5173').expect(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
    expect(allowed.headers['x-powered-by']).toBeUndefined();
    expect(allowed.body.ai.mode).toBe('mock');
  });

  it('applies a stricter AI rate limit to guests than to signed-in users', async () => {
    const { app } = createTestContext({ config: { nodeEnv: 'development' } });
    let limited = false;
    for (let i = 0; i < 16; i += 1) {
      const res = await request(app).post('/api/ai/expense').send({ message: 'I spent 20 on tea' });
      if (res.status === 429) {
        limited = true;
        expect(res.body.error.code).toBe('RATE_LIMITED');
        break;
      }
      expect(res.status).toBe(200);
    }
    expect(limited).toBe(true);
  });

  it('returns safe errors when AI is unavailable or unconfigured', async () => {
    const unavailable = {
      source: 'gemini' as const,
      async analyzeExpense(): Promise<never> {
        throw new Error('network down');
      },
      async roastExpense(): Promise<never> {
        throw new Error('network down');
      },
    };
    const { app } = createTestContext({ aiProvider: unavailable });
    const res = await request(app).post('/api/ai/expense').send({ message: 'I spent 20 on tea' }).expect(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('network down');
  });

  it('ships RLS-enabled migrations for both application tables', () => {
    const sql = readFileSync(
      fileURLToPath(new URL('../../../supabase/migrations/0001_init.sql', import.meta.url)),
      'utf8',
    ).toLowerCase();
    for (const table of ['expenses', 'allowances']) {
      expect(sql).toContain(`alter table public.${table} enable row level security`);
      for (const policy of ['select', 'insert', 'update', 'delete']) {
        expect(sql).toMatch(new RegExp(`create policy "${table}_${policy}_own"`));
      }
    }
    expect(sql).toContain('(select auth.uid()) = user_id');
    expect(sql.match(/with check \(\(select auth\.uid\(\)\) = user_id\)/g)?.length).toBeGreaterThanOrEqual(4);
  });
});
