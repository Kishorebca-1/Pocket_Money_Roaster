create table if not exists public.sms_devices (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80), token_hash text not null unique,
  encrypted_token text not null, revoked_at timestamptz, last_received_at timestamptz,
  last_processed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.sms_transactions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null references public.sms_devices(id) on delete cascade,
  sender text not null, amount numeric(12,2), transaction_type text not null check (transaction_type in ('income','expense','refund','transfer','unknown')),
  merchant text, transaction_date timestamptz not null, reference_id text, account_identifier text,
  fingerprint text not null, created_at timestamptz not null default now(), unique(user_id, fingerprint)
);
create index if not exists sms_transactions_user_date_idx on public.sms_transactions(user_id, transaction_date desc);
alter table public.sms_devices enable row level security;
alter table public.sms_transactions enable row level security;
revoke all on public.sms_devices, public.sms_transactions from anon;
grant select, insert, update, delete on public.sms_devices, public.sms_transactions to authenticated;
create policy sms_devices_owner on public.sms_devices for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy sms_transactions_owner on public.sms_transactions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
