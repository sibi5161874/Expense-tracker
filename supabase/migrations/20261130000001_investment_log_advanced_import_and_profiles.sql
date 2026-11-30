-- Migration: Investment Log Advanced Import Extensions & Brokerage Profiles
-- Supports Zerodha Tax P&L advanced import with FEE action, account linking, fees_source, and profiles.

-- 1. Extend action check constraint on investment_log to include 'FEE'
alter table public.investment_log drop constraint if exists investment_log_action_check;
alter table public.investment_log add constraint investment_log_action_check check (
  action in ('BUY', 'SELL', 'SIP', 'DIVIDEND', 'BONUS', 'SPLIT', 'FEE')
);

-- 2. Update generated column total_cashflow to handle 'FEE'
alter table public.investment_log drop column if exists total_cashflow;
alter table public.investment_log add column total_cashflow numeric(14,2) generated always as (
  case
    when action in ('BONUS', 'SPLIT') then 0
    when action = 'SELL' then quantity * price - fees
    when action = 'DIVIDEND' then price
    when action = 'FEE' then -fees
    else -(quantity * price + fees)
  end
) stored;

-- 3. Add new columns to investment_log
alter table public.investment_log
  add column if not exists account_id uuid references public.accounts(id) on delete set null,
  add column if not exists fees_source text,
  add column if not exists description text,
  add column if not exists source_metadata jsonb;

-- 4. Backfill account_id from linked_account_id if null
update public.investment_log set account_id = linked_account_id where account_id is null;

-- 5. Allow linked_account_id to be nullable for backwards-compatible flexibility
alter table public.investment_log alter column linked_account_id drop not null;

-- 6. Create index on account_id
create index if not exists investment_log_user_account_idx on public.investment_log (user_id, account_id);

-- 7. Create brokerage_profiles table for persisting broker & settlement account linking
create table if not exists public.brokerage_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  broker_name text not null,
  client_id text,
  broker_account_id uuid not null references public.accounts(id) on delete restrict,
  settlement_account_id uuid not null references public.accounts(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint brokerage_profiles_user_broker_client_key unique (user_id, broker_name, client_id)
);

create index if not exists brokerage_profiles_user_id_idx on public.brokerage_profiles (user_id);

alter table public.brokerage_profiles enable row level security;

create policy "brokerage_profiles_select_own" on public.brokerage_profiles
  for select using (auth.uid() = user_id);

create policy "brokerage_profiles_insert_own" on public.brokerage_profiles
  for insert with check (auth.uid() = user_id);

create policy "brokerage_profiles_update_own" on public.brokerage_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "brokerage_profiles_delete_own" on public.brokerage_profiles
  for delete using (auth.uid() = user_id);

create trigger set_updated_at
  before update on public.brokerage_profiles
  for each row execute function public.set_updated_at();
