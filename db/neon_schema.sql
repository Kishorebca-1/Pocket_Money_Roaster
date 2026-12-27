-- Pocket Roast AI — Neon (Lakebase Postgres) schema
-- Adapted from supabase/migrations/* for direct server-side Postgres access on Neon.
-- User isolation is enforced in the API DataStore layer using verified user_id from JWT.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  description text not null check (char_length(btrim(description)) between 1 and 120),
  category text not null check (
    category in ('Food', 'Snacks', 'Transport', 'Entertainment', 'Shopping', 'Education', 'Personal Care', 'Other')
  ),
  expense_date date not null,
  source text not null default 'manual' check (source in ('chat', 'manual', 'import')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_user_date_idx
  on public.expenses (user_id, expense_date desc, created_at desc);

create table if not exists public.allowances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  amount numeric(12, 2) not null check (amount > 0 and amount <= 10000000),
  period_type text not null check (period_type in ('daily', 'weekly', 'monthly', 'custom')),
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint allowances_period_range check (
    (period_type = 'custom' and start_date is not null and end_date is not null and end_date >= start_date)
    or (period_type <> 'custom' and start_date is null and end_date is null)
  )
);

create table if not exists public.sms_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  token_hash text not null unique,
  encrypted_token text not null,
  revoked_at timestamptz,
  last_received_at timestamptz,
  last_processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists sms_devices_user_idx
  on public.sms_devices (user_id);

create table if not exists public.sms_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  device_id uuid not null references public.sms_devices (id) on delete cascade,
  sender text not null,
  amount numeric(12, 2),
  transaction_type text not null check (transaction_type in ('income', 'expense', 'refund', 'transfer', 'unknown')),
  merchant text,
  transaction_date timestamptz not null,
  reference_id text,
  account_identifier text,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);

create index if not exists sms_transactions_user_date_idx
  on public.sms_transactions (user_id, transaction_date desc);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists allowances_set_updated_at on public.allowances;
create trigger allowances_set_updated_at
  before update on public.allowances
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Server-side RPC for SMS forwarder webhook ingestion
-- ---------------------------------------------------------------------------
create or replace function public.ingest_sms_webhook(
  p_token_hash text,
  p_sender text,
  p_amount numeric,
  p_transaction_type text,
  p_merchant text,
  p_transaction_date timestamptz,
  p_reference_id text,
  p_account_identifier text,
  p_fingerprint text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device record;
  v_now timestamptz := now();
  v_processed boolean := false;
  v_duplicate boolean := false;
begin
  select id, user_id, revoked_at
  into v_device
  from public.sms_devices
  where token_hash = p_token_hash
  limit 1;

  if not found or v_device.revoked_at is not null then
    return jsonb_build_object('ok', false, 'error', 'INVALID_DEVICE');
  end if;

  if p_transaction_type is not null
     and p_transaction_type <> 'unknown'
     and p_amount is not null then
    begin
      insert into public.sms_transactions (
        user_id,
        device_id,
        sender,
        amount,
        transaction_type,
        merchant,
        transaction_date,
        reference_id,
        account_identifier,
        fingerprint
      )
      values (
        v_device.user_id,
        v_device.id,
        p_sender,
        p_amount,
        p_transaction_type,
        p_merchant,
        p_transaction_date,
        p_reference_id,
        p_account_identifier,
        p_fingerprint
      );
      v_processed := true;
    exception
      when unique_violation then
        v_duplicate := true;
    end;
  end if;

  update public.sms_devices
  set
    last_received_at = v_now,
    last_processed_at = case when v_processed then v_now else last_processed_at end
  where id = v_device.id;

  return jsonb_build_object(
    'ok', true,
    'processed', v_processed,
    'duplicate', v_duplicate
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Gmail integration tables
-- ---------------------------------------------------------------------------
create table if not exists public.gmail_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  email text not null,
  encrypted_refresh_token text not null,
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists gmail_connections_set_updated_at on public.gmail_connections;
create trigger gmail_connections_set_updated_at
  before update on public.gmail_connections
  for each row execute function public.set_updated_at();

create table if not exists public.gmail_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  message_id text not null,
  reference_id text,
  fingerprint text not null,
  amount numeric(12, 2) not null,
  transaction_date date not null,
  merchant text,
  transaction_type text not null check (transaction_type in ('income', 'expense', 'refund', 'transfer', 'unknown')),
  account_identifier text,
  created_at timestamptz not null default now(),
  unique (user_id, message_id),
  unique (user_id, fingerprint)
);

create index if not exists gmail_transactions_user_date_idx
  on public.gmail_transactions (user_id, transaction_date desc, created_at desc);

-- ---------------------------------------------------------------------------
-- Savings bank table & atomic balance mutation function
-- ---------------------------------------------------------------------------
create table if not exists public.savings_bank (
  user_id uuid primary key,
  balance numeric(12, 2) not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists savings_bank_set_updated_at on public.savings_bank;
create trigger savings_bank_set_updated_at
  before update on public.savings_bank
  for each row execute function public.set_updated_at();

create or replace function public.change_savings_balance(
  p_user_id uuid,
  p_amount numeric,
  p_action text
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance numeric(12, 2);
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be positive';
  end if;

  insert into public.savings_bank (user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  if p_action = 'add' then
    update public.savings_bank
    set balance = round((balance + p_amount)::numeric, 2)
    where user_id = p_user_id
    returning balance into v_balance;
  elsif p_action = 'withdraw' then
    update public.savings_bank
    set balance = greatest(0, round((balance - p_amount)::numeric, 2))
    where user_id = p_user_id
    returning balance into v_balance;
  else
    raise exception 'Unsupported savings action: %', p_action;
  end if;

  return coalesce(v_balance, 0);
end;
$$;
