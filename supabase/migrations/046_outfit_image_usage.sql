-- Migration 046: outfit images are counted per month (G2-25).
--
-- What it does: adds the table outfit_image_monthly_usage (one row per user
-- and calendar month, UTC) and two functions the site calls with the service
-- role key:
--
--   * goo_take_outfit_image(user_id, limit) — counts one image if the user is
--     still under the month's limit. Returns one row: the new count (null when
--     the limit is already reached) and the month it was counted in. One
--     statement, so two images started at the same moment cannot both slip
--     past the limit.
--   * goo_return_outfit_image(user_id, month) — gives one image back to the
--     month it was counted in, when the generation failed after counting.
--
-- Why: /plans promises 50 / 180 / 450 outfit images a month on Basic / Pro /
-- Premium, but nothing counted them — any paid plan could make as many as it
-- liked, and nobody could see how many were left.
--
-- Without it: /api/generate-outfit cannot count, logs a warning and lets the
-- image through (as before this migration); the limits card shows the image
-- limit without the number used.
--
-- Adds a table and functions only. Changes no existing data. Idempotent.

create table if not exists public.outfit_image_monthly_usage (
  user_id     text    not null,
  usage_month date    not null,  -- first day of the month, UTC
  count       integer not null default 0 check (count >= 0),
  primary key (user_id, usage_month)
);

-- Service role only, as stylist_daily_usage and the billing tables: with the
-- public anon key the table is empty.
alter table public.outfit_image_monthly_usage enable row level security;

create or replace function public.goo_take_outfit_image(p_user_id text, p_limit integer)
returns table (images_used integer, counted_month date)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month date := date_trunc('month', timezone('utc', now()))::date;
  v_count integer;
begin
  if p_limit is not null and p_limit <= 0 then
    return query select null::integer, v_month;
    return;
  end if;

  insert into public.outfit_image_monthly_usage as u (user_id, usage_month, count)
  values (p_user_id, v_month, 1)
  on conflict (user_id, usage_month) do update
    set count = u.count + 1
    where p_limit is null or u.count < p_limit
  returning u.count into v_count;

  -- v_count null: the limit is reached, nothing was counted.
  return query select v_count, v_month;
end;
$$;

create or replace function public.goo_return_outfit_image(p_user_id text, p_month date)
returns void
language sql
security definer
set search_path = public
as $$
  update public.outfit_image_monthly_usage
     set count = greatest(count - 1, 0)
   where user_id = p_user_id
     and usage_month = p_month;
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. These move a user's limit, so only the service role keeps them.
revoke all on function public.goo_take_outfit_image(text, integer) from public;
revoke all on function public.goo_return_outfit_image(text, date) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_take_outfit_image(text, integer) from %I', r);
      execute format('revoke all on function public.goo_return_outfit_image(text, date) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_take_outfit_image(text, integer) to service_role;
    grant execute on function public.goo_return_outfit_image(text, date) to service_role;
    grant select, insert, update, delete on public.outfit_image_monthly_usage to service_role;
  end if;
end $$;
