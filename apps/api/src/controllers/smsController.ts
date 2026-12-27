import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env.js';
import {
  computeSmsFingerprint,
  createUnconfiguredSmsWebhookIngest,
  extractSmsTransaction,
  normalizeSmsReceivedAt,
  smsWebhookPayloadSchema,
  type SmsWebhookIngestFn,
} from '../services/smsService.js';
import { ValidationError, UnauthorizedError } from '../utils/errors.js';
import { asyncHandler } from '../utils/http.js';

const registration = z.object({ name: z.string().trim().min(1).max(80) }).strict();

const DEVICE_TOKEN_RE = /^sms_[A-Za-z0-9_-]{40,}$/;

function credential(req: Parameters<RequestHandler>[0]): string {
  const auth = req.header('authorization') ?? '';
  if (auth.startsWith('Bearer ')) {
    const token = auth.slice(7);
    if (DEVICE_TOKEN_RE.test(token)) return token;
  }
  const queryToken = typeof req.query.token === 'string' ? req.query.token : '';
  if (DEVICE_TOKEN_RE.test(queryToken)) {
    return queryToken;
  }
  throw new UnauthorizedError('Invalid device credential.');
}

export function createSmsController(
  config: AppConfig,
  ingestWebhook: SmsWebhookIngestFn = createUnconfiguredSmsWebhookIngest(),
): Record<string, RequestHandler> {
  return {
    register: asyncHandler(async (req, res) => {
      const input = registration.safeParse(req.body);
      if (!input.success) throw new ValidationError('Provide a device name.');
      const token = `sms_${randomBytes(32).toString('base64url')}`;
      const id = randomUUID();
      await req.store!.sms.createDevice(req.user!.id, {
        id,
        name: input.data.name,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        encryptedToken: token,
      });
      res.status(201).json({
        id,
        name: input.data.name,
        token,
        webhookUrl: `${config.nodeEnv === 'production' ? 'https' : 'http'}://${req.get('host')}/api/sms/webhook?token=${token}`,
        status: 'connected',
      });
    }),
    list: asyncHandler(async (req, res) => {
      const devices = await req.store!.sms.listDevices(req.user!.id);
      res.json({ devices });
    }),
    regenerate: asyncHandler(async (req, res) => {
      const token = `sms_${randomBytes(32).toString('base64url')}`;
      const device = await req.store!.sms.regenerateDevice(req.user!.id, req.params.id!, {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        encryptedToken: token,
      });
      if (!device) throw new ValidationError('Device not found.');
      res.json({
        ...device,
        token,
        webhookUrl: `${config.nodeEnv === 'production' ? 'https' : 'http'}://${req.get('host')}/api/sms/webhook?token=${token}`,
      });
    }),
    disconnect: asyncHandler(async (req, res) => {
      await req.store!.sms.revokeDevice(req.user!.id, req.params.id!);
      res.json({ disconnected: true });
    }),
    transactions: asyncHandler(async (req, res) => {
      const transactions = await req.store!.sms.listTransactions(req.user!.id);
      res.json({ transactions });
    }),
    webhook: asyncHandler(async (req, res) => {
      if (config.nodeEnv === 'production' && req.get('x-forwarded-proto') !== 'https') {
        return res.status(400).json({ error: { code: 'HTTPS_REQUIRED', message: 'HTTPS is required.' } });
      }
      const token = credential(req);
      const parsed = smsWebhookPayloadSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid SMS webhook payload.');

      const body = parsed.data;
      const text = (body.content ?? body.message)!;
      const receivedAt = normalizeSmsReceivedAt(body.receivedAt ?? body.timestamp);
      const record = extractSmsTransaction(text, receivedAt, body.sender);
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const fingerprint = computeSmsFingerprint(body.sender, text, receivedAt, record);

      const outcome = await ingestWebhook({
        tokenHash,
        sender: body.sender,
        amount: record?.amount ?? null,
        transactionType: record?.transactionType ?? null,
        merchant: record?.merchant ?? null,
        transactionDate: record?.transactionDate ?? receivedAt,
        referenceId: record?.referenceId ?? null,
        accountIdentifier: record?.accountIdentifier ?? null,
        fingerprint,
      });

      return res.status(record ? 200 : 202).json({
        accepted: true,
        processed: outcome.processed,
        duplicate: outcome.duplicate,
      });
    }),
  };
}
