-- Ibadah Quest — Security Hardening, Storage Bounds & Account Deletion RPC (HIGH-09, HIGH-10, LOW-10)
-- LOCAL MIGRATION FILE ONLY: review and test on a staging branch BEFORE applying to production.
--
-- 1. BACKUP FIRST:
--    Take a Supabase backup / point-in-time snapshot (or `pg_dump --schema-only` + table backup) before running.
--
-- 2. PRE-CHECK EXISTING DATA (run in SQL Editor; expect 0 rows for each query):
--    SELECT user_id, pg_column_size(state) AS bytes FROM public.user_states WHERE pg_column_size(state) > 524288 OR jsonb_typeof(state) <> 'object';
--    SELECT user_id, length(display_name), length(avatar), theme, xp, level FROM public.profiles
--      WHERE length(display_name) > 120 OR length(avatar) > 128 OR theme NOT IN ('light','dark','night','system')
--         OR xp < 0 OR level < 1 OR current_streak < 0 OR best_streak < 0 OR perfect_days < 0 OR total_prayers < 0;
--    SELECT user_id, log_date FROM public.daily_logs
--      WHERE pg_column_size(prayers) > 16384 OR pg_column_size(deeds) > 16384 OR pg_column_size(voluntary) > 16384
--         OR jsonb_typeof(prayers) <> 'object' OR jsonb_typeof(deeds) <> 'object' OR jsonb_typeof(voluntary) <> 'object';
--    SELECT user_id, id FROM public.dhikr_sessions
--      WHERE length(id) NOT BETWEEN 1 AND 128 OR length(phrase) > 200 OR count < 0 OR count > 1000000 OR target < 1 OR target > 1000000;
--    SELECT user_id, count(*) FROM public.daily_logs GROUP BY user_id HAVING count(*) > 400;
--    SELECT user_id, count(*) FROM public.dhikr_sessions GROUP BY user_id HAVING count(*) > 500;
--
-- 3. APPLY:
--    Run on staging first, verify `delete_my_account()` with a disposable test user, then apply via
--    Supabase Dashboard -> SQL Editor or `npx supabase db push` after linking.
--    Note: Enable Supabase Spend Cap + DB storage alerts (>70% / >85%) in Dashboard as companion controls.
--
-- 4. DETECTION (weekly read-only check):
--    SELECT relname, pg_total_relation_size(relid) AS bytes FROM pg_catalog.pg_statio_user_tables WHERE schemaname = 'public' ORDER BY bytes DESC;
--    SELECT user_id, count(*) FROM public.dhikr_sessions GROUP BY user_id ORDER BY count(*) DESC LIMIT 10;
--    SELECT user_id, count(*) FROM public.daily_logs GROUP BY user_id ORDER BY count(*) DESC LIMIT 10;
--
-- 5. ROLLBACK (if needed):
--    DROP TRIGGER IF EXISTS trg_daily_logs_row_cap ON public.daily_logs;
--    DROP TRIGGER IF EXISTS trg_dhikr_sessions_row_cap ON public.dhikr_sessions;
--    DROP FUNCTION IF EXISTS public.enforce_daily_logs_row_cap();
--    DROP FUNCTION IF EXISTS public.enforce_dhikr_sessions_row_cap();
--    DROP FUNCTION IF EXISTS public.delete_my_account();
--    ALTER TABLE public.user_states DROP CONSTRAINT IF EXISTS chk_user_states_state_object,
--      DROP CONSTRAINT IF EXISTS chk_user_states_state_size,
--      DROP CONSTRAINT IF EXISTS chk_user_states_schema_version,
--      DROP CONSTRAINT IF EXISTS chk_user_states_revision_pos;
--    ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS chk_profiles_nonneg_ints,
--      DROP CONSTRAINT IF EXISTS chk_profiles_theme,
--      DROP CONSTRAINT IF EXISTS chk_profiles_text_lengths;
--    ALTER TABLE public.daily_logs DROP CONSTRAINT IF EXISTS chk_daily_logs_prayers_size,
--      DROP CONSTRAINT IF EXISTS chk_daily_logs_deeds_size,
--      DROP CONSTRAINT IF EXISTS chk_daily_logs_voluntary_size;
--    ALTER TABLE public.dhikr_sessions DROP CONSTRAINT IF EXISTS chk_dhikr_sessions_text_lengths,
--      DROP CONSTRAINT IF EXISTS chk_dhikr_sessions_counts;

-- Explicit least-privilege table grants (LOW-10)
revoke all on table
  public.user_states,
  public.profiles,
  public.daily_logs,
  public.dhikr_sessions
from anon, public;

grant select, insert, update, delete on table
  public.user_states,
  public.profiles,
  public.daily_logs,
  public.dhikr_sessions
to authenticated;

grant all on table
  public.user_states,
  public.profiles,
  public.daily_logs,
  public.dhikr_sessions
to service_role;

-- Payload & schema bounds on public.user_states (HIGH-09)
alter table public.user_states
  drop constraint if exists chk_user_states_state_object,
  add constraint chk_user_states_state_object check (jsonb_typeof(state) = 'object');

alter table public.user_states
  drop constraint if exists chk_user_states_state_size,
  add constraint chk_user_states_state_size check (pg_column_size(state) <= 524288);

alter table public.user_states
  drop constraint if exists chk_user_states_schema_version,
  add constraint chk_user_states_schema_version check (schema_version between 1 and 10);

alter table public.user_states
  drop constraint if exists chk_user_states_revision_pos,
  add constraint chk_user_states_revision_pos check (revision >= 1);

-- Value & length bounds on public.profiles (HIGH-09, LOW-10)
alter table public.profiles
  drop constraint if exists chk_profiles_nonneg_ints,
  add constraint chk_profiles_nonneg_ints check (
    xp >= 0
    and level >= 1
    and current_streak >= 0
    and best_streak >= 0
    and perfect_days >= 0
    and total_prayers >= 0
  );

alter table public.profiles
  drop constraint if exists chk_profiles_theme,
  add constraint chk_profiles_theme check (theme in ('light', 'dark', 'night', 'system'));

alter table public.profiles
  drop constraint if exists chk_profiles_text_lengths,
  add constraint chk_profiles_text_lengths check (length(display_name) <= 120 and length(avatar) <= 128);

-- Payload bounds on public.daily_logs (HIGH-09)
alter table public.daily_logs
  drop constraint if exists chk_daily_logs_prayers_size,
  add constraint chk_daily_logs_prayers_size check (jsonb_typeof(prayers) = 'object' and pg_column_size(prayers) <= 16384);

alter table public.daily_logs
  drop constraint if exists chk_daily_logs_deeds_size,
  add constraint chk_daily_logs_deeds_size check (jsonb_typeof(deeds) = 'object' and pg_column_size(deeds) <= 16384);

alter table public.daily_logs
  drop constraint if exists chk_daily_logs_voluntary_size,
  add constraint chk_daily_logs_voluntary_size check (jsonb_typeof(voluntary) = 'object' and pg_column_size(voluntary) <= 16384);

-- Text & numeric bounds on public.dhikr_sessions (HIGH-09, LOW-10)
alter table public.dhikr_sessions
  drop constraint if exists chk_dhikr_sessions_text_lengths,
  add constraint chk_dhikr_sessions_text_lengths check (length(id) between 1 and 128 and length(phrase) <= 200);

alter table public.dhikr_sessions
  drop constraint if exists chk_dhikr_sessions_counts,
  add constraint chk_dhikr_sessions_counts check (
    count >= 0 and count <= 1000000
    and target >= 1 and target <= 1000000
  );

-- Per-user row cap triggers (HIGH-09)
-- Uses advisory xact lock to serialize concurrent inserts per user and skips cap on PK upsert updates.
create or replace function public.enforce_daily_logs_row_cap()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('daily_logs:' || new.user_id::text));
  if exists (
    select 1 from public.daily_logs
    where user_id = new.user_id and log_date = new.log_date
  ) then
    return new;
  end if;
  if (select count(*) from public.daily_logs where user_id = new.user_id) >= 400 then
    raise exception 'daily_logs row limit (400) exceeded for user'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_daily_logs_row_cap() from public, anon, authenticated;

drop trigger if exists trg_daily_logs_row_cap on public.daily_logs;
create trigger trg_daily_logs_row_cap
  before insert on public.daily_logs
  for each row
  execute function public.enforce_daily_logs_row_cap();

create or replace function public.enforce_dhikr_sessions_row_cap()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('dhikr_sessions:' || new.user_id::text));
  if exists (
    select 1 from public.dhikr_sessions
    where user_id = new.user_id and id = new.id
  ) then
    return new;
  end if;
  if (select count(*) from public.dhikr_sessions where user_id = new.user_id) >= 500 then
    raise exception 'dhikr_sessions row limit (500) exceeded for user'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_dhikr_sessions_row_cap() from public, anon, authenticated;

drop trigger if exists trg_dhikr_sessions_row_cap on public.dhikr_sessions;
create trigger trg_dhikr_sessions_row_cap
  before insert on public.dhikr_sessions
  for each row
  execute function public.enforce_dhikr_sessions_row_cap();

-- Self-service full account deletion RPC (HIGH-10)
-- Deletes strictly the caller's own auth.users row; ON DELETE CASCADE wipes user_states, profiles, daily_logs, dhikr_sessions.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required'
      using errcode = 'insufficient_privilege';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
