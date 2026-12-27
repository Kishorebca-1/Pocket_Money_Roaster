import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { AppConfig } from '../config/env.js';
import { ServiceUnavailableError, UnauthorizedError, ValidationError } from '../utils/errors.js';

export const smsWebhookPayloadSchema = z
  .object({
    sender: z.string().trim().min(1).max(200),
    content: z.string().max(4000).optional(),
    message: z.string().max(4000).optional(),
    receivedAt: z.union([z.string().trim().min(1).max(64), z.number().finite()]).optional(),
    timestamp: z.union([z.string().trim().min(1).max(64), z.number().finite()]).optional(),
    sourceLabel: z.string().max(100).optional(),
    originalDestination: z.string().max(100).optional(),
  })
  .passthrough()
  .refine((v) => Boolean((v.content ?? v.message)?.trim()), 'Message content is required.');

export type SmsWebhookPayload = z.infer<typeof smsWebhookPayloadSchema>;

export type SmsTransactionType = 'income' | 'expense' | 'refund' | 'transfer' | 'unknown';

export interface ExtractedSmsTransaction {
  amount: number;
  transactionType: SmsTransactionType;
  referenceId: string | null;
  merchant: string | null;
  accountIdentifier: string | null;
  transactionDate: string;
  sender: string;
}

export interface SmsWebhookIngestParams {
  tokenHash: string;
  sender: string;
  amount: number | null;
  transactionType: SmsTransactionType | null;
  merchant: string | null;
  transactionDate: string;
  referenceId: string | null;
  accountIdentifier: string | null;
  fingerprint: string;
}

export interface SmsWebhookIngestResult {
  ok: boolean;
  processed: boolean;
  duplicate: boolean;
}

export type SmsWebhookIngestFn = (params: SmsWebhookIngestParams) => Promise<SmsWebhookIngestResult>;

export function normalizeSmsReceivedAt(raw?: string | number): string {
  if (raw === undefined) return new Date().toISOString();

  let ms: number;
  if (typeof raw === 'number') {
    ms = raw < 1e12 ? raw * 1000 : raw;
  } else if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    ms = num < 1e12 ? num * 1000 : num;
  } else {
    ms = Date.parse(raw);
  }

  if (!Number.isFinite(ms)) {
    throw new ValidationError('Invalid timestamp in SMS webhook payload.');
  }

  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError('Invalid timestamp in SMS webhook payload.');
  }
  return date.toISOString();
}

export function extractSmsTransaction(
  text: string,
  receivedAt: string,
  sender: string,
): ExtractedSmsTransaction | null {
  if (/\b(otp|one.time password|verification code|promo|offer|sale|unsubscribe)\b/i.test(text)) {
    return null;
  }

  const match = text.match(/(?:₹\s?|INR\.?\s?|Rs\.?\s?)([\d,]+(?:\.\d{1,2})?)/i);
  if (!match) return null;

  const parsedAmount = Number(match[1]!.replaceAll(',', ''));
  if (!(parsedAmount > 0 && parsedAmount <= 10_000_000)) return null;
  const amount = Math.round(parsedAmount * 100) / 100;

  const transactionType: SmsTransactionType = /\brefund(?:ed)?\b/i.test(text)
    ? 'refund'
    : /\b(credited|credit|salary|received)\b/i.test(text)
      ? 'income'
      : /\b(transfer|transferred|sent to own)\b/i.test(text)
        ? 'transfer'
        : /\b(debited|debit|deducted|withdrawn|paid|purchase|purchased|payment|spent|sent|upi|recharge|subscription|bill)\b/i.test(
              text,
            )
          ? 'expense'
          : 'unknown';

  const referenceId =
    text.match(/(?:ref(?:erence)?|txn|transaction|utr)[\s#:.-]*([A-Z0-9]{6,})/i)?.[1] ?? null;
  const merchant =
    text.match(/(?: at | to )([A-Z][A-Z0-9 &.'-]{1,45})/i)?.[1]?.trim() ?? null;
  const accountIdentifier =
    text.match(/(?:a\/c|account|card)[\sX*-]*([X*\d]{3,})/i)?.[1] ?? null;

  return {
    amount,
    transactionType,
    referenceId,
    merchant,
    accountIdentifier,
    transactionDate: receivedAt,
    sender,
  };
}

export function computeSmsFingerprint(
  sender: string,
  text: string,
  receivedAt: string,
  record: ExtractedSmsTransaction | null,
): string {
  const normalizedSender = sender.toLowerCase();
  const msgFingerprint = createHash('sha256')
    .update(`${normalizedSender}|${text.replace(/\s+/g, ' ').trim().toLowerCase()}|${receivedAt}`)
    .digest('hex');

  return createHash('sha256')
    .update(
      `${record?.referenceId ?? ''}|${record?.sender.toLowerCase() ?? normalizedSender}|${record?.amount ?? ''}|${receivedAt.slice(0, 10)}|${msgFingerprint}`,
    )
    .digest('hex');
}

export function createSupabaseSmsWebhookIngest(config: AppConfig): SmsWebhookIngestFn {
  return async (params) => {
    if (!config.supabaseUrl || !config.supabasePublishableKey) {
      throw new ServiceUnavailableError('AUTH_NOT_CONFIGURED', 'Sign-in is not configured.');
    }

    const client = createClient(config.supabaseUrl, config.supabasePublishableKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await client.rpc('ingest_sms_webhook', {
      p_token_hash: params.tokenHash,
      p_sender: params.sender,
      p_amount: params.amount,
      p_transaction_type: params.transactionType,
      p_merchant: params.merchant,
      p_transaction_date: params.transactionDate,
      p_reference_id: params.referenceId,
      p_account_identifier: params.accountIdentifier,
      p_fingerprint: params.fingerprint,
    });

    if (error) throw error;

    const result = data as { ok?: boolean; processed?: boolean; duplicate?: boolean } | null;
    if (!result?.ok) {
      throw new UnauthorizedError('Device credential is invalid or revoked.');
    }

    return {
      ok: true,
      processed: Boolean(result.processed),
      duplicate: Boolean(result.duplicate),
    };
  };
}
