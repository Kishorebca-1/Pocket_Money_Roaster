create table if not exists public.savings_bank (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance numeric(12,2) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

alter table public.savings_bank enable row level security;
revoke all on table public.savings_bank from anon;
grant select, insert, update on table public.savings_bank to authenticated;
drop policy if exists savings_bank_select_own on public.savings_bank;
create policy savings_bank_select_own on public.savings_bank for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists savings_bank_insert_own on public.savings_bank;
create policy savings_bank_insert_own on public.savings_bank for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists savings_bank_update_own on public.savings_bank;
create policy savings_bank_update_own on public.savings_bank for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.change_savings_balance(p_user_id uuid, p_amount numeric, p_action text)
returns numeric language plpgsql security invoker set search_path = '' as $$
declare new_balance numeric(12,2);
begin
  if p_user_id <> (select auth.uid()) or p_amount <= 0 or p_action not in ('deposit', 'withdraw') then
    raise exception 'Invalid savings operation';
  end if;
  insert into public.savings_bank (user_id, balance) values (p_user_id, 0) on conflict (user_id) do nothing;
  update public.savings_bank set balance = balance + case when p_action = 'deposit' then p_amount else -p_amount end, updated_at = now()
    where user_id = p_user_id and (p_action = 'deposit' or balance >= p_amount)
    returning balance into new_balance;
  if new_balance is null then raise exception 'Insufficient savings balance'; end if;
  return new_balance;
end;
$$;
revoke all on function public.change_savings_balance(uuid, numeric, text) from public, anon;
grant execute on function public.change_savings_balance(uuid, numeric, text) to authenticated;
