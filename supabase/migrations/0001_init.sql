-- Pocket Roast AI — initial schema
-- Run in the Supabase SQL editor or with `supabase db push` / `supabase migration up`.
-- Tables are owned by authenticated users and protected with Row Level Security.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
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
  user_id uuid not null unique references auth.users (id) on delete cascade,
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
-- Privileges: only authenticated users get table access; RLS decides rows.
-- The anon key (used for guest auth endpoints and guest AI requests) has no
-- table privileges, and no service-role key is ever shipped to the browser.
-- ---------------------------------------------------------------------------
revoke all on table public.expenses from anon;
revoke all on table public.allowances from anon;
grant select, insert, update, delete on table public.expenses to authenticated;
grant select, insert, update, delete on table public.allowances to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.expenses enable row level security;
alter table public.allowances enable row level security;

drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own" on public.expenses
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own" on public.expenses
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own" on public.expenses
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own" on public.expenses
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "allowances_select_own" on public.allowances;
create policy "allowances_select_own" on public.allowances
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "allowances_insert_own" on public.allowances;
create policy "allowances_insert_own" on public.allowances
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "allowances_update_own" on public.allowances;
create policy "allowances_update_own" on public.allowances
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "allowances_delete_own" on public.allowances;
create policy "allowances_delete_own" on public.allowances
  for delete to authenticated
  using ((select auth.uid()) = user_id);
