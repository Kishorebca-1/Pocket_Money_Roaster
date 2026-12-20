import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

import { createClient } from '@supabase/supabase-js';
import type { AppConfig } from '../config/env.js';
import { ServiceUnavailableError, ValidationError } from '../utils/errors.js';
import { asyncHandler } from '../utils/http.js';

const states = new Map<string, { userId: string; accessToken: string; expires: number }>();
const scope = 'https://www.googleapis.com/auth/gmail.readonly';
function key(config: AppConfig): Buffer {
  if (!config.gmailTokenEncryptionKey) throw new ServiceUnavailableError('GMAIL_NOT_CONFIGURED', 'Gmail integration is not configured.');
  return createHash('sha256').update(config.gmailTokenEncryptionKey).digest();
}
function encrypt(value: string, config: AppConfig): string {
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key(config), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${data.toString('base64url')}`;
}
function decrypt(value: string, config: AppConfig): string {
  const [iv, tag, data] = value.split('.'); const decipher = createDecipheriv('aes-256-gcm', key(config), Buffer.from(iv!, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag!, 'base64url')); return Buffer.concat([decipher.update(Buffer.from(data!, 'base64url')), decipher.final()]).toString('utf8');
}
function requireGoogle(config: AppConfig): void {
  if (!config.googleClientId || !config.googleClientSecret || !config.googleRedirectUri) throw new ServiceUnavailableError('GMAIL_NOT_CONFIGURED', 'Gmail integration is not configured.');
}
async function tokenRequest(config: AppConfig, body: URLSearchParams): Promise<Record<string, unknown>> {
  requireGoogle(config); const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    if (body.get('grant_type') === 'refresh_token') {
      throw new ValidationError('Gmail authorization needs to be renewed. Disconnect Gmail, connect it again, then retry sync.');
    }
    console.error('[gmail] OAuth token exchange failed', { status: response.status, reason: payload.error ?? 'unknown' });
    throw new ValidationError('Google authorization could not be completed. Check the OAuth client callback URL and try connecting Gmail again.');
  }
  return await response.json() as Record<string, unknown>;
}
function authUrl(config: AppConfig, state: string): string {
  requireGoogle(config); const query = new URLSearchParams({ client_id: config.googleClientId!, redirect_uri: config.googleRedirectUri!, response_type: 'code', access_type: 'offline', prompt: 'consent', scope, state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}
async function googleApi(config: AppConfig, accessToken: string, url: string, init?: RequestInit): Promise<any> {
  const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${accessToken}`, ...(init?.headers ?? {}) } });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: { status?: string; message?: string; errors?: Array<{ reason?: string }> } };
    const reason = payload.error?.errors?.[0]?.reason ?? payload.error?.status ?? 'unknown';
    console.error('[gmail] Gmail API request failed', { status: response.status, reason });
    if (reason === 'accessNotConfigured' || reason === 'SERVICE_DISABLED') {
      throw new ValidationError('Gmail API is not enabled for this Google Cloud project. Enable Gmail API in Google Cloud Console, wait a few minutes, then retry.');
    }
    if (reason === 'insufficientPermissions' || response.status === 401) {
      throw new ValidationError('Gmail permission is missing or expired. Disconnect Gmail, reconnect, and approve Gmail read-only access.');
    }
    if (response.status === 429) throw new ValidationError('Google temporarily rate limited Gmail sync. Wait a minute and retry.');
    throw new ValidationError(`Gmail could not complete the sync request (Google status ${response.status}, ${reason}). Check that Gmail API is enabled and reconnect Gmail if needed.`);
  }
  return response.json();
}
function client(config: AppConfig, token: string) {
  if (!config.supabaseUrl || !config.supabasePublishableKey) throw new ServiceUnavailableError('AUTH_NOT_CONFIGURED', 'Sign-in is not configured.');
  return createClient(config.supabaseUrl, config.supabasePublishableKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
}
function financial(s: string): boolean { return /\b(debit(?:ed)?|credit(?:ed)?|upi|payment|paid|purchase|receipt|recharge|subscription|bill|refund|transaction|transfer)\b/i.test(s); }
function extract(text: string, messageDate?: string): { amount: number; date: string; merchant: string; type: string; reference: string | null; account: string | null } | null {
  if (!financial(text)) return null;
  const amount = text.match(/(?:₹|INR\s?|Rs\.?\s?)([\d,]+(?:\.\d{1,2})?)/i)?.[1]?.replaceAll(',', '');
  if (!amount || Number(amount) <= 0) return null;
  const type = /refund/i.test(text) ? 'refund' : /\b(credited|credit|salary|received)\b/i.test(text) ? 'income' : /\b(transfer|sent to own)\b/i.test(text) ? 'transfer' : /\b(debit|paid|purchase|payment|spent|recharge|subscription|bill)\b/i.test(text) ? 'expense' : 'unknown';
  const reference = text.match(/(?:ref(?:erence)?|txn|transaction|utr)[\s#:.-]*([A-Z0-9]{6,})/i)?.[1] ?? null;
  const account = text.match(/(?:a\/c|account|card)[\sX*-]*([X*\d]{3,})/i)?.[1] ?? null;
  const emailDate = messageDate ? new Date(messageDate) : null;
  const istParts = emailDate && !Number.isNaN(emailDate.getTime())
    ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(emailDate)
    : [];
  const hintedDate = istParts.length ? `${istParts.find((part) => part.type === 'year')?.value}-${istParts.find((part) => part.type === 'month')?.value}-${istParts.find((part) => part.type === 'day')?.value}` : null;
  const date = text.match(/\b(\d{4}-\d{2}-\d{2})\b/)?.[1] ?? hintedDate ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const merchant = text.match(/(?: at | to | from )([A-Z][A-Z0-9 &.'-]{1,45})/i)?.[1]?.trim() ?? 'Financial transaction';
  return { amount: Number(amount), date, merchant, type, reference, account };
}
export function createGmailController(config: AppConfig): Record<string, RequestHandler> {
  return {
    transactions: asyncHandler(async (req, res) => {
      const { data, error } = await client(config, req.accessToken!).from('gmail_transactions')
        .select('id,message_id,reference_id,amount,transaction_date,merchant,transaction_type,account_identifier,created_at')
        .eq('user_id', req.user!.id).order('transaction_date', { ascending: false }).order('created_at', { ascending: false }).limit(250);
      if (error) throw error;
      res.status(200).json({ transactions: data ?? [] });
    }),
    connect: asyncHandler(async (req, res) => {
      const state = randomBytes(32).toString('base64url'); states.set(state, { userId: req.user!.id, accessToken: req.accessToken!, expires: Date.now() + 10 * 60_000 });
      res.json({ url: authUrl(config, state) });
    }),
    callback: asyncHandler(async (req, res) => {
      const state = String(req.query.state ?? ''); const saved = states.get(state); states.delete(state);
      if (!saved || saved.expires < Date.now()) throw new ValidationError('Gmail authorization expired. Please try again.');
      const tokens = await tokenRequest(config, new URLSearchParams({ code: String(req.query.code ?? ''), client_id: config.googleClientId!, client_secret: config.googleClientSecret!, redirect_uri: config.googleRedirectUri!, grant_type: 'authorization_code' }));
      if (!tokens.refresh_token) throw new ValidationError('Google did not return a refresh token. Disconnect the app in Google Account settings and try again.');
      const profile = await googleApi(config, String(tokens.access_token), 'https://gmail.googleapis.com/gmail/v1/users/me/profile');
      const supabase = createClient(config.supabaseUrl!, config.supabasePublishableKey!, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${saved.accessToken}` } } });
      const { error } = await supabase.from('gmail_connections').upsert({ user_id: saved.userId, email: profile.emailAddress, encrypted_refresh_token: encrypt(String(tokens.refresh_token), config) });
      if (error) throw error;
      res.redirect(`${config.clientOrigins[0]}/dashboard?gmail=connected`);
    }),
    status: asyncHandler(async (req, res) => {
      const { data, error } = await client(config, req.accessToken!).from('gmail_connections').select('email,last_sync_at').eq('user_id', req.user!.id).maybeSingle();
      if (error) throw error;
      const { count } = await client(config, req.accessToken!).from('gmail_transactions').select('id', { count: 'exact', head: true }).eq('user_id', req.user!.id);
      res.json({ connected: Boolean(data), email: data?.email ?? null, lastSyncAt: data?.last_sync_at ?? null, detected: count ?? 0 });
    }),
    sync: asyncHandler(async (req, res) => {
      const db = client(config, req.accessToken!); const { data, error } = await db.from('gmail_connections').select('*').eq('user_id', req.user!.id).maybeSingle();
      if (error) throw error; if (!data) throw new ValidationError('Connect Gmail before syncing.');
      const tokens = await tokenRequest(config, new URLSearchParams({ refresh_token: decrypt(data.encrypted_refresh_token, config), client_id: config.googleClientId!, client_secret: config.googleClientSecret!, grant_type: 'refresh_token' }));
      const listed = await googleApi(config, String(tokens.access_token), 'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=newer_than%3A1y&maxResults=100'); let detected = 0; let inserted = 0;
      for (const item of listed.messages ?? []) {
        if (!item.id) continue; const old = await db.from('gmail_transactions').select('id').eq('user_id', req.user!.id).eq('message_id', item.id).maybeSingle();
        const msg = await googleApi(config, String(tokens.access_token), `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=full`);
        const relevantHeaders = (msg.payload?.headers ?? []).filter((h: { name?: string }) => ['subject','from','date'].includes((h.name ?? '').toLowerCase()));
        const parts = [msg.snippet ?? '', ...relevantHeaders.map((h: { value?: string }) => h.value ?? '')];
        const messageDate = relevantHeaders.find((h: { name?: string }) => (h.name ?? '').toLowerCase() === 'date')?.value;
        const record = extract(parts.join(' '), messageDate); if (!record) continue; detected++;
        const fingerprint = createHash('sha256').update(`${record.date}|${record.amount}|${record.merchant.toLowerCase()}|${record.type}|${record.reference ?? ''}`).digest('hex');
        const values = { reference_id: record.reference, fingerprint, amount: record.amount, transaction_date: record.date, merchant: record.merchant.slice(0, 120), transaction_type: record.type, account_identifier: record.account };
        const result = old.data
          ? await db.from('gmail_transactions').update(values).eq('user_id', req.user!.id).eq('id', old.data.id)
          : await db.from('gmail_transactions').insert({ id: randomUUID(), user_id: req.user!.id, message_id: item.id, ...values });
        if (!result.error && !old.data) inserted++;
      }
      await db.from('gmail_connections').update({ last_sync_at: new Date().toISOString() }).eq('user_id', req.user!.id);
      res.json({ scanned: listed.messages?.length ?? 0, detected, inserted });
    }),
    disconnect: asyncHandler(async (req, res) => {
      const db = client(config, req.accessToken!); const { data } = await db.from('gmail_connections').select('encrypted_refresh_token').eq('user_id', req.user!.id).maybeSingle();
      if (data) { try { requireGoogle(config); await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: decrypt(data.encrypted_refresh_token, config) }) }); } catch { /* Google may already have revoked it. */ } }
      const { error } = await db.from('gmail_connections').delete().eq('user_id', req.user!.id); if (error) throw error;
      const removed = await db.from('gmail_transactions').delete().eq('user_id', req.user!.id); if (removed.error) throw removed.error;
      res.json({ disconnected: true });
    }),
  };
}
