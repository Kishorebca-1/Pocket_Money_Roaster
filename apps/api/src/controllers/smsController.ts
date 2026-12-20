import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import type { AppConfig } from '../config/env.js';
import { ServiceUnavailableError, ValidationError, UnauthorizedError } from '../utils/errors.js';
import { asyncHandler } from '../utils/http.js';

const registration = z.object({ name: z.string().trim().min(1).max(80) }).strict();
const payload = z.object({ sender: z.string().trim().min(1).max(200), content: z.string().max(4000).optional(), message: z.string().max(4000).optional(), receivedAt: z.union([z.string().datetime(), z.number().finite()]).optional(), timestamp: z.string().datetime().optional(), sourceLabel: z.string().max(100).optional(), originalDestination: z.string().max(100).optional() }).passthrough().refine((v) => Boolean(v.content ?? v.message), 'Message content is required.');
function db(config: AppConfig, token: string) {
  if (!config.supabaseUrl || !config.supabasePublishableKey) throw new ServiceUnavailableError('AUTH_NOT_CONFIGURED', 'Sign-in is not configured.');
  return createClient(config.supabaseUrl, config.supabasePublishableKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
}
function credential(req: Parameters<RequestHandler>[0]): string {
  const auth = req.header('authorization') ?? '';
  if (!/^Bearer sms_[A-Za-z0-9_-]{40,}$/.test(auth)) throw new UnauthorizedError('Invalid device credential.');
  return auth.slice(7);
}
function extract(text: string, receivedAt: string, sender: string) {
  if (/\b(otp|one.time password|verification code|promo|offer|sale|unsubscribe)\b/i.test(text)) return null;
  const match = text.match(/(?:₹|INR\s?|Rs\.?\s?)([\d,]+(?:\.\d{1,2})?)/i); if (!match) return null;
  const amount = Number(match[1]!.replaceAll(',', '')); if (!(amount > 0 && amount <= 10_000_000)) return null;
  const transactionType = /refund/i.test(text) ? 'refund' : /\b(credited|credit|salary|received)\b/i.test(text) ? 'income' : /\b(transfer|sent to own)\b/i.test(text) ? 'transfer' : /\b(debit|paid|purchase|payment|spent|recharge|subscription|bill)\b/i.test(text) ? 'expense' : 'unknown';
  const reference = text.match(/(?:ref(?:erence)?|txn|transaction|utr)[\s#:.-]*([A-Z0-9]{6,})/i)?.[1] ?? null;
  const merchant = text.match(/(?: at | to )([A-Z][A-Z0-9 &.'-]{1,45})/i)?.[1]?.trim() ?? null;
  const account = text.match(/(?:a\/c|account|card)[\sX*-]*([X*\d]{3,})/i)?.[1] ?? null;
  return { amount, transactionType, reference, merchant, account, transactionDate: receivedAt, sender };
}
export function createSmsController(config: AppConfig): Record<string, RequestHandler> {
 return {
  register: asyncHandler(async (req,res) => { const input=registration.safeParse(req.body); if(!input.success) throw new ValidationError('Provide a device name.'); const token=`sms_${randomBytes(32).toString('base64url')}`; const id=randomUUID(); const {error}=await db(config,req.accessToken!).from('sms_devices').insert({id,user_id:req.user!.id,name:input.data.name,token_hash:createHash('sha256').update(token).digest('hex'),encrypted_token:token}); if(error) throw error; res.status(201).json({id,name:input.data.name,token,webhookUrl:`${config.nodeEnv==='production'?'https':'http'}://${req.get('host')}/api/sms/webhook`,status:'connected'}); }),
  list: asyncHandler(async(req,res)=>{const {data,error}=await db(config,req.accessToken!).from('sms_devices').select('id,name,created_at,revoked_at,last_received_at,last_processed_at').eq('user_id',req.user!.id).order('created_at',{ascending:false});if(error)throw error;res.json({devices:data??[]});}),
  regenerate: asyncHandler(async(req,res)=>{const token=`sms_${randomBytes(32).toString('base64url')}`;const client=db(config,req.accessToken!);const {data,error}=await client.from('sms_devices').update({token_hash:createHash('sha256').update(token).digest('hex'),encrypted_token:token,revoked_at:null}).eq('id',req.params.id).eq('user_id',req.user!.id).select('id,name').maybeSingle();if(error)throw error;if(!data)throw new ValidationError('Device not found.');res.json({...data,token,webhookUrl:`${config.nodeEnv==='production'?'https':'http'}://${req.get('host')}/api/sms/webhook`});}),
  disconnect: asyncHandler(async(req,res)=>{const {error}=await db(config,req.accessToken!).from('sms_devices').update({revoked_at:new Date().toISOString()}).eq('id',req.params.id).eq('user_id',req.user!.id);if(error)throw error;res.json({disconnected:true});}),
  transactions: asyncHandler(async(req,res)=>{const {data,error}=await db(config,req.accessToken!).from('sms_transactions').select('id,sender,amount,transaction_type,merchant,transaction_date,reference_id,account_identifier,created_at').eq('user_id',req.user!.id).order('transaction_date',{ascending:false}).limit(100);if(error)throw error;res.json({transactions:data??[]});}),
  webhook: asyncHandler(async(req,res)=>{if(config.nodeEnv==='production'&&req.get('x-forwarded-proto')!=='https')return res.status(400).json({error:{code:'HTTPS_REQUIRED',message:'HTTPS is required.'}});const token=credential(req);const parsed=payload.safeParse(req.body);if(!parsed.success)throw new ValidationError('Invalid SMS webhook payload.');const d=db(config,token);const tokenHash=createHash('sha256').update(token).digest('hex');const {data:device,error}=await d.from('sms_devices').select('id,user_id,revoked_at').eq('token_hash',tokenHash).maybeSingle();if(error)throw error;if(!device||device.revoked_at)throw new UnauthorizedError('Device credential is invalid or revoked.');const body=parsed.data;const text=body.content??body.message!;const rawDate=body.receivedAt??body.timestamp??Date.now();const receivedAt=new Date(typeof rawDate==='number'?rawDate:rawDate).toISOString();const record=extract(text,receivedAt,body.sender);const msgFingerprint=createHash('sha256').update(`${body.sender.toLowerCase()}|${text.replace(/\s+/g,' ').trim().toLowerCase()}|${receivedAt}`).digest('hex');const fingerprint=createHash('sha256').update(`${record?.reference??''}|${record?.sender.toLowerCase()??body.sender.toLowerCase()}|${record?.amount??''}|${receivedAt.slice(0,10)}|${msgFingerprint}`).digest('hex');const update={last_received_at:new Date().toISOString()};let duplicate=false;if(record&&record.transactionType!=='unknown'){const {error:insertError}=await d.from('sms_transactions').insert({id:randomUUID(),user_id:device.user_id,device_id:device.id,...record,fingerprint});if(insertError?.code==='23505')duplicate=true;else if(insertError)throw insertError;else Object.assign(update,{last_processed_at:new Date().toISOString()});}const {error:updateError}=await d.from('sms_devices').update(update).eq('id',device.id);if(updateError)throw updateError;return res.status(record?200:202).json({accepted:true,processed:Boolean(record&&record.transactionType!=='unknown'&&!duplicate),duplicate});})
 };
}
