-- Ibadah Quest — Normalized Postgres schema + optimistic concurrency revision
-- Run this in Supabase Dashboard -> SQL Editor (or via `npx supabase db push` after linking).

alter table public.user_states
  add column if not exists revision integer not null default 1;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar text not null default '',
  xp integer not null default 0,
  level integer not null default 1,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  perfect_days integer not null default 0,
  total_prayers integer not null default 0,
  theme text not null default 'light',
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  prayers jsonb not null default '{}'::jsonb,
  deeds jsonb not null default '{}'::jsonb,
  voluntary jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)
);

create index if not exists idx_daily_logs_user_date
  on public.daily_logs (user_id, log_date desc);

create table if not exists public.dhikr_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  phrase text not null default '',
  count integer not null default 0,
  target integer not null default 33,
  completed_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_dhikr_sessions_user_time
  on public.dhikr_sessions (user_id, completed_at desc);

alter table public.profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.dhikr_sessions enable row level security;

-- profiles policies
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete to authenticated
  using (auth.uid() = user_id);

-- daily_logs policies
drop policy if exists "Users can read own daily logs" on public.daily_logs;
create policy "Users can read own daily logs"
  on public.daily_logs for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own daily logs" on public.daily_logs;
create policy "Users can insert own daily logs"
  on public.daily_logs for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own daily logs" on public.daily_logs;
create policy "Users can update own daily logs"
  on public.daily_logs for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own daily logs" on public.daily_logs;
create policy "Users can delete own daily logs"
  on public.daily_logs for delete to authenticated
  using (auth.uid() = user_id);

-- dhikr_sessions policies
drop policy if exists "Users can read own dhikr sessions" on public.dhikr_sessions;
create policy "Users can read own dhikr sessions"
  on public.dhikr_sessions for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own dhikr sessions" on public.dhikr_sessions;
create policy "Users can insert own dhikr sessions"
  on public.dhikr_sessions for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own dhikr sessions" on public.dhikr_sessions;
create policy "Users can update own dhikr sessions"
  on public.dhikr_sessions for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own dhikr sessions" on public.dhikr_sessions;
create policy "Users can delete own dhikr sessions"
  on public.dhikr_sessions for delete to authenticated
  using (auth.uid() = user_id);
