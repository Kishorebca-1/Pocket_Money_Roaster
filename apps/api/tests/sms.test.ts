import { createHash } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  extractSmsTransaction,
  normalizeSmsReceivedAt,
  type SmsWebhookIngestFn,
  type SmsWebhookIngestParams,
} from '../src/services/smsService.js';
import { normalizePgConnectionString } from '../src/database/postgres.js';
import { UnauthorizedError } from '../src/utils/errors.js';
import { authHeader, createTestContext } from './helpers.js';

const VALID_TOKEN = 'sms_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdef';
const VALID_TOKEN_HASH = createHash('sha256').update(VALID_TOKEN).digest('hex');
const REVOKED_TOKEN = 'sms_ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ';

function createMemorySmsIngest() {
  const saved: SmsWebhookIngestParams[] = [];
  const fingerprints = new Set<string>();

  const ingest: SmsWebhookIngestFn = async (params) => {
    if (params.tokenHash !== VALID_TOKEN_HASH) {
      throw new UnauthorizedError('Device credential is invalid or revoked.');
    }
    if (params.transactionType && params.transactionType !== 'unknown' && params.amount !== null) {
      if (fingerprints.has(params.fingerprint)) {
        return { ok: true, processed: false, duplicate: true };
      }
      fingerprints.add(params.fingerprint);
      saved.push(params);
      return { ok: true, processed: true, duplicate: false };
    }
    return { ok: true, processed: false, duplicate: false };
  };

  return { ingest, saved };
}

describe('SMS transaction extraction and date normalization', () => {
  it('extracts standard Indian bank debited SMS with Rs., UPI, merchant, ref, and account', () => {
    const res = extractSmsTransaction(
      'Your A/c XX1234 is debited by Rs. 249.50 on 27-Dec-26 at SWIGGY via UPI. Ref: 636123456789.',
      '2026-12-27T07:00:00.000Z',
      'HDFCBK',
    );
    expect(res).toEqual({
      amount: 249.5,
      transactionType: 'expense',
      referenceId: '636123456789',
      merchant: 'SWIGGY via UPI. Ref',
      accountIdentifier: '1234',
      transactionDate: '2026-12-27T07:00:00.000Z',
      sender: 'HDFCBK',
    });
  });

  it('extracts rupee symbol with optional space and deducted/withdrawn/sent/UPI keywords', () => {
    const res1 = extractSmsTransaction(
      '₹ 1,200 deducted from Card XX9876 at ZOMATO',
      '2026-12-27T07:00:00.000Z',
      'ICICIB',
    );
    expect(res1?.amount).toBe(1200);
    expect(res1?.transactionType).toBe('expense');

    const res2 = extractSmsTransaction(
      'INR 85.00 sent via UPI to CHAI POINT',
      '2026-12-27T07:00:00.000Z',
      'SBIUPI',
    );
    expect(res2?.amount).toBe(85);
    expect(res2?.transactionType).toBe('expense');
  });

  it('ignores OTP and promotional messages', () => {
    expect(
      extractSmsTransaction(
        'Your OTP is 482910 for Rs. 500 transaction at Amazon.',
        '2026-12-27T07:00:00.000Z',
        'HDFCBK',
      ),
    ).toBeNull();
  });

  it('normalizes ISO strings with timezone offsets and numeric timestamp strings', () => {
    expect(normalizeSmsReceivedAt('2026-12-27T12:30:00+05:30')).toBe('2026-12-27T07:00:00.000Z');
    expect(normalizeSmsReceivedAt('1735282800000')).toBe(new Date(1735282800000).toISOString());
    expect(normalizeSmsReceivedAt('1735282800')).toBe(new Date(1735282800 * 1000).toISOString());
  });
});

describe('POST /api/sms/webhook', () => {
  it('accepts forwarded payment SMS with +05:30 offset and persists typed transaction fields', async () => {
    const { ingest, saved } = createMemorySmsIngest();
    const { app } = createTestContext({ smsWebhookIngest: ingest });

    const res = await request(app)
      .post('/api/sms/webhook')
      .set('Authorization', `Bearer ${VALID_TOKEN}`)
      .send({
        sender: 'VM-HDFCBK',
        content: 'A/c XX4321 debited by Rs. 350.00 at BLINKIT Ref 9988776655',
        receivedAt: '2026-12-27T12:30:00+05:30',
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ accepted: true, processed: true, duplicate: false });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      tokenHash: VALID_TOKEN_HASH,
      sender: 'VM-HDFCBK',
      amount: 350,
      transactionType: 'expense',
      referenceId: '9988776655',
      accountIdentifier: '4321',
      transactionDate: '2026-12-27T07:00:00.000Z',
    });
  });

  it('deduplicates repeated webhook deliveries of the same SMS', async () => {
    const { ingest, saved } = createMemorySmsIngest();
    const { app } = createTestContext({ smsWebhookIngest: ingest });

    const payload = {
      sender: 'AD-SBIUPI',
      message: 'Rs 120 debited via UPI to CANTEEN Ref 1122334455',
      timestamp: '1735282800000',
    };

    const first = await request(app)
      .post('/api/sms/webhook')
      .set('Authorization', `Bearer ${VALID_TOKEN}`)
      .send(payload);
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ accepted: true, processed: true, duplicate: false });

    const second = await request(app)
      .post('/api/sms/webhook')
      .set('Authorization', `Bearer ${VALID_TOKEN}`)
      .send(payload);
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ accepted: true, processed: false, duplicate: true });
    expect(saved).toHaveLength(1);
  });

  it('rejects invalid or revoked device tokens with 401', async () => {
    const { ingest } = createMemorySmsIngest();
    const { app } = createTestContext({ smsWebhookIngest: ingest });

    const badFormat = await request(app)
      .post('/api/sms/webhook')
      .set('Authorization', 'Bearer not-a-device-token')
      .send({ sender: 'HDFCBK', content: 'Rs 100 debited' });
    expect(badFormat.status).toBe(401);

    const revoked = await request(app)
      .post('/api/sms/webhook')
      .set('Authorization', `Bearer ${REVOKED_TOKEN}`)
      .send({ sender: 'HDFCBK', content: 'Rs 100 debited' });
    expect(revoked.status).toBe(401);
  });

  it('accepts device token via ?token= query parameter when no Authorization header is sent', async () => {
    const { ingest, saved } = createMemorySmsIngest();
    const { app } = createTestContext({ smsWebhookIngest: ingest });

    const res = await request(app)
      .post(`/api/sms/webhook?token=${VALID_TOKEN}`)
      .send({
        sender: 'VM-HDFCBK',
        content: 'A/c XX4321 debited by Rs. 199.00 at ZOMATO Ref 7766554433',
        receivedAt: '2026-12-27T12:30:00+05:30',
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ accepted: true, processed: true, duplicate: false });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      tokenHash: VALID_TOKEN_HASH,
      amount: 199,
      transactionType: 'expense',
    });
  });

  it('rejects invalid timestamps with 400', async () => {
    const { ingest } = createMemorySmsIngest();
    const { app } = createTestContext({ smsWebhookIngest: ingest });

    const res = await request(app)
      .post('/api/sms/webhook')
      .set('Authorization', `Bearer ${VALID_TOKEN}`)
      .send({ sender: 'HDFCBK', content: 'Rs 100 debited', receivedAt: 'not-a-date' });
    expect(res.status).toBe(400);
  });
});

describe('Authenticated /api/sms device and transaction routes (DataStore)', () => {
  it('registers, lists, regenerates, and disconnects SMS devices scoped to the user', async () => {
    const { app } = createTestContext();

    const created = await request(app)
      .post('/api/sms/devices')
      .set(authHeader('user-1'))
      .send({ name: 'My Android' });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe('My Android');
    expect(created.body.token).toMatch(/^sms_/);

    const list1 = await request(app).get('/api/sms/devices').set(authHeader('user-1'));
    expect(list1.status).toBe(200);
    expect(list1.body.devices).toHaveLength(1);
    expect(list1.body.devices[0].id).toBe(created.body.id);

    const list2 = await request(app).get('/api/sms/devices').set(authHeader('user-2'));
    expect(list2.status).toBe(200);
    expect(list2.body.devices).toHaveLength(0);

    const regen = await request(app)
      .post(`/api/sms/devices/${created.body.id}/regenerate`)
      .set(authHeader('user-1'));
    expect(regen.status).toBe(200);
    expect(regen.body.token).toMatch(/^sms_/);

    const disc = await request(app)
      .delete(`/api/sms/devices/${created.body.id}`)
      .set(authHeader('user-1'));
    expect(disc.status).toBe(200);
    expect(disc.body).toEqual({ disconnected: true });

    const tx = await request(app).get('/api/sms/transactions').set(authHeader('user-1'));
    expect(tx.status).toBe(200);
    expect(tx.body.transactions).toEqual([]);
  });
});

describe('normalizePgConnectionString', () => {
  it('upgrades sslmode=require/prefer/verify-ca to verify-full unless uselibpqcompat is set', () => {
    expect(
      normalizePgConnectionString('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require'),
    ).toBe('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=verify-full');
    expect(
      normalizePgConnectionString('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=prefer'),
    ).toBe('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=verify-full');
    expect(
      normalizePgConnectionString('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require&uselibpqcompat=true'),
    ).toBe('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require&uselibpqcompat=true');
    expect(
      normalizePgConnectionString('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=verify-full'),
    ).toBe('postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=verify-full');
  });
});
