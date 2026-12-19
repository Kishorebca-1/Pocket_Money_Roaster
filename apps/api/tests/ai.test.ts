import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { addDays, todayInIST } from '@pocket-roast/shared';
import { authHeader, createTestContext } from './helpers.js';

const expenseMessage = 'I spent ₹100 on momos today.';

describe('AI expense endpoint (MOCK_AI, clearly labelled)', () => {
  it('guides a signed-in student through one financial planning choice at a time', async () => {
    const { app } = createTestContext();
    await request(app).put('/api/allowance').set(authHeader()).send({ amount: 4000, periodType: 'monthly' }).expect(200);
    await request(app).post('/api/expenses').set(authHeader()).send({ amount: 500, description: 'Momos', category: 'Food', date: todayInIST() }).expect(201);

    const start = await request(app).post('/api/ai/financial-coach').set(authHeader()).send({ step: 'start' }).expect(200);
    expect(start.body.source).toBe('mock');
    expect(start.body.step).toBe('goal');
    expect(start.body.message).toContain('₹3500');
    expect(start.body.options).toHaveLength(4);

    const goal = await request(app).post('/api/ai/financial-coach').set(authHeader()).send({ step: 'goal', goal: 'save' }).expect(200);
    expect(goal.body.step).toBe('plan');
    expect(goal.body.options).toHaveLength(3);

    const plan = await request(app).post('/api/ai/financial-coach').set(authHeader()).send({ step: 'plan', answer: 'track' }).expect(200);
    expect(plan.body.step).toBe('complete');
    expect(plan.body.options).toHaveLength(0);
  });

  it('requires authentication and validates financial coach turns', async () => {
    const { app } = createTestContext();
    await request(app).post('/api/ai/financial-coach').send({ step: 'start' }).expect(401);
    await request(app).post('/api/ai/financial-coach').set(authHeader()).send({ step: 'goal' }).expect(400);
  });

  it('extracts and validates a clear guest expense without saving it server-side', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/ai/expense')
      .send({ message: expenseMessage, language: 'auto', roastMode: 'savage', idempotencyKey: 'guest-msg-0001' })
      .expect(200);

    expect(res.body.source).toBe('mock');
    expect(res.body.saved).toBe(false);
    expect(res.body.expense).toBeNull();
    expect(res.body.analysis).toMatchObject({
      intent: 'expense',
      amount: 100,
      description: 'Momos',
      category: 'Food',
      detected_language: 'english',
      detected_script: 'latin',
      expense_date: todayInIST(),
    });
    expect(res.body.analysis.roast.length).toBeGreaterThan(10);
    expect(typeof res.body.analysis.saving_tip).toBe('string');
    expect(res.body.analysis.saving_tip.length).toBeGreaterThan(10);
    expect(res.body.analysis.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it('automatically saves an expense for a signed-in user and is idempotent on retries', async () => {
    const { app } = createTestContext();
    const payload = { message: expenseMessage, language: 'auto', roastMode: 'friendly', idempotencyKey: 'auth-msg-0001' };

    const first = await request(app).post('/api/ai/expense').set(authHeader()).send(payload).expect(200);
    expect(first.body.saved).toBe(true);
    expect(first.body.expense).toMatchObject({ amount: 100, description: 'Momos', category: 'Food', source: 'chat' });
    expect(first.body.expense.userId).toBe('user-1');

    const second = await request(app).post('/api/ai/expense').set(authHeader()).send(payload).expect(200);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.expense.id).toBe(first.body.expense.id);

    const list = await request(app).get('/api/expenses').set(authHeader()).expect(200);
    expect(list.body.expenses).toHaveLength(1);
  });

  it('prevents duplicate records under concurrent retries of the same request', async () => {
    const { app, backend } = createTestContext();
    const payload = { message: 'I spent ₹250 on a bus pass today', roastMode: 'savage', idempotencyKey: 'concurrent-0001' };

    const [a, b] = await Promise.all([
      request(app).post('/api/ai/expense').set(authHeader('user-9')).send(payload),
      request(app).post('/api/ai/expense').set(authHeader('user-9')).send(payload),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(backend.getUserState('user-9').expenses).toHaveLength(1);
  });

  it('asks for clarification instead of inventing a missing amount', async () => {
    const { app, backend } = createTestContext();
    const res = await request(app)
      .post('/api/ai/expense')
      .set(authHeader())
      .send({ message: 'I spent on momos today', roastMode: 'savage', idempotencyKey: 'missing-amount-01' })
      .expect(200);

    expect(res.body.analysis.intent).toBe('clarification_required');
    expect(res.body.analysis.amount).toBeNull();
    expect(res.body.analysis.saving_tip).toBeNull();
    expect(res.body.analysis.clarification).toMatch(/amount|how much/i);
    expect(res.body.saved).toBe(false);
    expect(backend.getUserState('user-1').expenses).toHaveLength(0);
  });

  it('rejects unrealistically large or invalid amounts and non-expense input', async () => {
    const { app } = createTestContext();

    const huge = await request(app)
      .post('/api/ai/expense')
      .send({ message: 'I spent 99999999999 on momos' })
      .expect(200);
    expect(huge.body.analysis.intent).toBe('clarification_required');
    expect(huge.body.analysis.amount).toBeNull();

    const notExpense = await request(app).post('/api/ai/expense').send({ message: 'Hello, how are you?' }).expect(200);
    expect(notExpense.body.analysis.intent).toBe('not_expense');
    expect(notExpense.body.saved).toBe(false);
    expect(notExpense.body.analysis.saving_tip).toBeNull();
  });

  it('rejects malformed request bodies with a safe validation error', async () => {
    const { app } = createTestContext();
    const empty = await request(app).post('/api/ai/expense').send({ message: '   ' }).expect(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');

    const badKey = await request(app)
      .post('/api/ai/expense')
      .send({ message: expenseMessage, idempotencyKey: 'bad key!' })
      .expect(400);
    expect(badKey.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('AI language and roast mode behaviour', () => {
  const cases = [
    { message: 'Maine aaj 100 rupaye mein momos khaya', language: 'auto', detected: 'hinglish', script: 'latin' },
    { message: 'Ami aaj 100 taka diye momos kheyechi', language: 'auto', detected: 'banglish', script: 'latin' },
    { message: 'আজ ১০০ টাকায় মোমো খেলাম', language: 'auto', detected: 'bengali', script: 'bengali' },
    { message: 'I spent 100 on momos', language: 'bengali', detected: 'bengali', script: 'bengali' },
    { message: 'Ami 100 taka diye momos khelam', language: 'banglish', detected: 'banglish', script: 'latin' },
  ] as const;

  it.each(cases)('detects/preserves $detected for "$message"', async ({ message, language, detected, script }) => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/ai/expense')
      .send({ message, language, roastMode: 'savage' })
      .expect(200);
    expect(res.body.analysis.intent).toBe('expense');
    expect(res.body.analysis.detected_language).toBe(detected);
    expect(res.body.analysis.detected_script).toBe(script);
    expect(res.body.analysis.amount).toBe(100);
    expect(res.body.analysis.category).toBe('Food');
    if (script === 'bengali') {
      expect(res.body.analysis.roast).toMatch(/[\u0980-\u09FF]/);
      expect(res.body.analysis.saving_tip).toMatch(/[\u0980-\u09FF]/);
    } else {
      expect(res.body.analysis.roast).not.toMatch(/[\u0980-\u09FF]/);
    }
    expect(res.body.analysis.saving_tip).toBeTruthy();
  });

  it('selects distinct tones for the three roast modes', async () => {
    const { app } = createTestContext();
    const roasts: string[] = [];
    for (const roastMode of ['friendly', 'savage', 'ultra_savage'] as const) {
      const res = await request(app)
        .post('/api/ai/expense')
        .send({ message: expenseMessage, roastMode })
        .expect(200);
      roasts.push(res.body.analysis.roast);
    }
    expect(new Set(roasts).size).toBe(3);
  });

  it('derives yesterday in Asia/Kolkata when the user says yesterday', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/ai/expense')
      .send({ message: 'I spent ₹40 on tea yesterday' })
      .expect(200);
    expect(res.body.analysis.expense_date).toBe(addDays(todayInIST(), -1));
  });
});

describe('AI roast and motivation endpoints', () => {
  it('roasts a manually supplied expense for guests', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/ai/roast')
      .send({
        amount: 350,
        description: 'Gaming skin',
        category: 'Entertainment',
        date: todayInIST(),
        language: 'hinglish',
        roastMode: 'ultra_savage',
      })
      .expect(200);
    expect(res.body.source).toBe('mock');
    expect(res.body.detected_language).toBe('hinglish');
    expect(res.body.roast_mode).toBe('ultra_savage');
    expect(res.body.roast.length).toBeGreaterThan(10);
    expect(res.body.saving_tip.length).toBeGreaterThan(10);
  });

  it('validates roast input', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/ai/roast')
      .send({ amount: -10, description: '', category: 'Food', date: 'bad-date' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns original curated mentor dialogue per situation and mentor', async () => {
    const { app } = createTestContext();
    const res = await request(app)
      .post('/api/ai/motivation')
      .send({ situation: 'spending_mistake', mentorId: 'kael' })
      .expect(200);
    expect(res.body).toMatchObject({
      mentorId: 'kael',
      situation: 'spending_mistake',
      source: 'curated',
    });
    expect(res.body.dialogue).toMatch(/defeat/i);

    const second = await request(app).post('/api/ai/motivation').send({ situation: 'savings_milestone' }).expect(200);
    expect(second.body.mentorId).toBe('rin');
    expect(second.body.dialogue.length).toBeGreaterThan(20);

    await request(app).post('/api/ai/motivation').send({ situation: 'nonsense' }).expect(400);
  });
});
