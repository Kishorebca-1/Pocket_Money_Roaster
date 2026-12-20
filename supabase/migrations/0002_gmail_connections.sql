-- Gmail OAuth credentials and extracted message metadata. Tokens are encrypted by the API.
create table if not exists public.gmail_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  encrypted_refresh_token text not null,
  last_sync_at timestamptz,
  sync_cursor text,
  created_at timestamptz not null default now()
);
create table if not exists public.gmail_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id text not null,
  reference_id text,
  fingerprint text not null,
  amount numeric(12,2) not null check (amount > 0),
  transaction_date date not null,
  merchant text not null,
  transaction_type text not null check (transaction_type in ('income','expense','refund','transfer','unknown')),
  account_identifier text,
  created_at timestamptz not null default now(),
  unique(user_id, message_id), unique(user_id, fingerprint)
);
create index if not exists gmail_transactions_user_date_idx on public.gmail_transactions(user_id, transaction_date desc);
alter table public.gmail_connections enable row level security;
alter table public.gmail_transactions enable row level security;
revoke all on public.gmail_connections, public.gmail_transactions from anon;
grant select, insert, update, delete on public.gmail_connections, public.gmail_transactions to authenticated;
create policy gmail_connections_owner on public.gmail_connections for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy gmail_transactions_owner on public.gmail_transactions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
