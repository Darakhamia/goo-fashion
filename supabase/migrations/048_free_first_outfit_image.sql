-- Migration 048: the first outfit image is free, once per account (G2-24).
--
-- What it does: adds the table outfit_image_free_trial (one row per user who
-- has taken their free image) and two functions the site calls with the
-- service role key:
--
--   * goo_take_free_outfit_image(user_id) — marks the free image as taken.
--     Returns true when this call took it, false when it was already taken.
--     One insert with "on conflict do nothing", so two images started at the
--     same moment cannot both be free.
--   * goo_return_free_outfit_image(user_id) — gives the free image back when
--     the generation failed after taking it.
--
-- Why: David's decision of 2026-12-07 — a newcomer gets the first outfit
-- image without a paid plan. Before it, Free had no image generation at all,
-- so the onboarding could not end with a picture of the shopper's first look.
--
-- Without it: /api/generate-outfit cannot mark the free image as taken and
-- gives no free image at all (Free answers with the usual upgrade prompt, as
-- before this migration). Paid plans are not affected.
--
-- Adds a table and functions only. Changes no existing data. Idempotent.

create table if not exists public.outfit_image_free_trial (
  user_id  text        primary key,
  taken_at timestamptz not null default now()
);

-- Service role only, as outfit_image_monthly_usage: with the public anon key
-- the table is empty.
alter table public.outfit_image_free_trial enable row level security;

create or replace function public.goo_take_free_outfit_image(p_user_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_taken text;
begin
  insert into public.outfit_image_free_trial (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing
  returning user_id into v_taken;
  return v_taken is not null;
end;
$$;

create or replace function public.goo_return_free_outfit_image(p_user_id text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.outfit_image_free_trial where user_id = p_user_id;
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. These hand out a free image, so only the service role keeps them.
revoke all on function public.goo_take_free_outfit_image(text) from public;
revoke all on function public.goo_return_free_outfit_image(text) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_take_free_outfit_image(text) from %I', r);
      execute format('revoke all on function public.goo_return_free_outfit_image(text) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_take_free_outfit_image(text) to service_role;
    grant execute on function public.goo_return_free_outfit_image(text) to service_role;
    grant select, insert, update, delete on public.outfit_image_free_trial to service_role;
  end if;
end $$;
