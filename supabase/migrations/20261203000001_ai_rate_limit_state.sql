-- Persists last-known Groq BYOK rate-limit state per user so the meter renders on page load.
create table if not exists public.ai_rate_limit_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  model text not null,
  requests_limit integer,
  requests_remaining integer,
  requests_reset_at timestamptz,
  tokens_limit integer,
  tokens_remaining integer,
  tokens_reset_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.ai_rate_limit_state enable row level security;

create policy "ai_rate_limit_state_select_own" on public.ai_rate_limit_state
  for select using (auth.uid() = user_id);

create policy "ai_rate_limit_state_insert_own" on public.ai_rate_limit_state
  for insert with check (auth.uid() = user_id);

create policy "ai_rate_limit_state_update_own" on public.ai_rate_limit_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "ai_rate_limit_state_delete_own" on public.ai_rate_limit_state
  for delete using (auth.uid() = user_id);
