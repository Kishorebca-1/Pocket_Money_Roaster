import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import type { AppConfig } from '../config/env.js';
import {
  computeSmsFingerprint,
  createSupabaseSmsWebhookIngest,
  extractSmsTransaction,
  normalizeSmsReceivedAt,
  smsWebhookPayloadSchema,
  type SmsWebhookIngestFn,
} from '../services/smsService.js';
import { ServiceUnavailableError, ValidationError, UnauthorizedError } from '../utils/errors.js';
import { asyncHandler } from '../utils/http.js';

const registration = z.object({ name: z.string().trim().min(1).max(80) }).strict();

function db(config: AppConfig, token: string) {
  if (!config.supabaseUrl || !config.supabasePublishableKey) {
    throw new ServiceUnavailableError('AUTH_NOT_CONFIGURED', 'Sign-in is not configured.');
  }
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

function credential(req: Parameters<RequestHandler>[0]): string {
  const auth = req.header('authorization') ?? '';
  if (!/^Bearer sms_[A-Za-z0-9_-]{40,}$/.test(auth)) {
    throw new UnauthorizedError('Invalid device credential.');
  }
  return auth.slice(7);
}

export function createSmsController(
  config: AppConfig,
  ingestWebhook: SmsWebhookIngestFn = createSupabaseSmsWebhookIngest(config),
): Record<string, RequestHandler> {
  return {
    register: asyncHandler(async (req, res) => {
      const input = registration.safeParse(req.body);
      if (!input.success) throw new ValidationError('Provide a device name.');
      const token = `sms_${randomBytes(32).toString('base64url')}`;
      const id = randomUUID();
      const { error } = await db(config, req.accessToken!)
        .from('sms_devices')
        .insert({
          id,
          user_id: req.user!.id,
          name: input.data.name,
          token_hash: createHash('sha256').update(token).digest('hex'),
          encrypted_token: token,
        });
      if (error) throw error;
      res.status(201).json({
        id,
        name: input.data.name,
        token,
        webhookUrl: `${config.nodeEnv === 'production' ? 'https' : 'http'}://${req.get('host')}/api/sms/webhook`,
        status: 'connected',
      });
    }),
    list: asyncHandler(async (req, res) => {
      const { data, error } = await db(config, req.accessToken!)
        .from('sms_devices')
        .select('id,name,created_at,revoked_at,last_received_at,last_processed_at')
        .eq('user_id', req.user!.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      res.json({ devices: data ?? [] });
    }),
    regenerate: asyncHandler(async (req, res) => {
      const token = `sms_${randomBytes(32).toString('base64url')}`;
      const client = db(config, req.accessToken!);
      const { data, error } = await client
        .from('sms_devices')
        .update({
          token_hash: createHash('sha256').update(token).digest('hex'),
          encrypted_token: token,
          revoked_at: null,
        })
        .eq('id', req.params.id)
        .eq('user_id', req.user!.id)
        .select('id,name')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new ValidationError('Device not found.');
      res.json({
        ...data,
        token,
        webhookUrl: `${config.nodeEnv === 'production' ? 'https' : 'http'}://${req.get('host')}/api/sms/webhook`,
      });
    }),
    disconnect: asyncHandler(async (req, res) => {
      const { error } = await db(config, req.accessToken!)
        .from('sms_devices')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', req.params.id)
        .eq('user_id', req.user!.id);
      if (error) throw error;
      res.json({ disconnected: true });
    }),
    transactions: asyncHandler(async (req, res) => {
      const { data, error } = await db(config, req.accessToken!)
        .from('sms_transactions')
        .select(
          'id,sender,amount,transaction_type,merchant,transaction_date,reference_id,account_identifier,created_at',
        )
        .eq('user_id', req.user!.id)
        .order('transaction_date', { ascending: false })
        .limit(100);
      if (error) throw error;
      res.json({ transactions: data ?? [] });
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
