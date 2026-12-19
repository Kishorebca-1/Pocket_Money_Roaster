-- Pocket Roast AI initial schema
-- Tables: expenses, allowances. All rows are owned by an auth user and protected by RLS.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(12, 2) not null check (amount >= 0),
  description text not null,
  category text not null,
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
  amount numeric(12, 2) not null check (amount >= 0),
  period_type text not null check (period_type in ('daily', 'weekly', 'monthly', 'custom')),
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists allowances_set_updated_at on public.allowances;
create trigger allowances_set_updated_at
  before update on public.allowances
  for each row execute function public.set_updated_at();

alter table public.expenses enable row level security;
alter table public.allowances enable row level security;

drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own"
  on public.expenses for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own"
  on public.expenses for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own"
  on public.expenses for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own"
  on public.expenses for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "allowances_select_own" on public.allowances;
create policy "allowances_select_own"
  on public.allowances for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "allowances_insert_own" on public.allowances;
create policy "allowances_insert_own"
  on public.allowances for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "allowances_update_own" on public.allowances;
create policy "allowances_update_own"
  on public.allowances for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "allowances_delete_own" on public.allowances;
create policy "allowances_delete_own"
  on public.allowances for delete
  to authenticated
  using (auth.uid() = user_id);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.allowances to authenticated;
revoke all on public.expenses from anon;
revoke all on public.allowances from anon;
