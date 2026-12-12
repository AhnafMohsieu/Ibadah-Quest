-- Ibadah Quest — Grant table privileges required alongside RLS policies
-- Run this in Supabase Dashboard -> SQL Editor (or via `npx supabase db push` after linking).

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
