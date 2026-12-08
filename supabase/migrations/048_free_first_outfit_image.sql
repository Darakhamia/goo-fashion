-- Migration 048: the first outfit image is free, once per account (G2-24).
--
-- What it does: adds the table outfit_image_free_trial (one row per user who
-- has started or used their free image) and three functions the site calls
-- with the service role key:
--
--   * goo_take_free_outfit_image(user_id) — holds the free image for one
--     generation. True when this call holds it. A row that is used, or held in
--     the last 10 minutes, answers false. One statement, so two images started
--     at the same moment cannot both be free.
--   * goo_finish_free_outfit_image(user_id) — the picture was made: the free
--     image is used for good (used_at).
--   * goo_return_free_outfit_image(user_id) — the generation failed: the hold
--     is dropped and the free image is there again.
--
-- A hold that is neither finished nor returned — the site restarted mid
-- generation, or the database answered after the site stopped waiting — lapses
-- after 10 minutes, so the free image is not lost.
--
-- Why: David's decision of 2026-12-07 — a newcomer gets the first outfit
-- image without a paid plan. Before it, Free had no image generation at all,
-- so the onboarding could not end with a picture of the shopper's first look.
--
-- Without it: /api/generate-outfit cannot hold the free image and gives no
-- free image at all (Free answers with the usual upgrade prompt, as before
-- this migration). Paid plans are not affected.
--
-- Adds a table and functions only. Changes no existing data. Idempotent.

create table if not exists public.outfit_image_free_trial (
  user_id  text        primary key,
  taken_at timestamptz not null default now(),  -- when the last hold started
  used_at  timestamptz                          -- set once the picture was made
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
  insert into public.outfit_image_free_trial as t (user_id, taken_at)
  values (p_user_id, now())
  on conflict (user_id) do update
    set taken_at = now()
    where t.used_at is null
      and t.taken_at < now() - interval '10 minutes'
  returning t.user_id into v_taken;
  return v_taken is not null;
end;
$$;

create or replace function public.goo_finish_free_outfit_image(p_user_id text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.outfit_image_free_trial
     set used_at = now()
   where user_id = p_user_id
     and used_at is null;
$$;

create or replace function public.goo_return_free_outfit_image(p_user_id text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.outfit_image_free_trial
   where user_id = p_user_id
     and used_at is null;
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. These hand out a free image, so only the service role keeps them.
revoke all on function public.goo_take_free_outfit_image(text) from public;
revoke all on function public.goo_finish_free_outfit_image(text) from public;
revoke all on function public.goo_return_free_outfit_image(text) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_take_free_outfit_image(text) from %I', r);
      execute format('revoke all on function public.goo_finish_free_outfit_image(text) from %I', r);
      execute format('revoke all on function public.goo_return_free_outfit_image(text) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_take_free_outfit_image(text) to service_role;
    grant execute on function public.goo_finish_free_outfit_image(text) to service_role;
    grant execute on function public.goo_return_free_outfit_image(text) to service_role;
    grant select, insert, update, delete on public.outfit_image_free_trial to service_role;
  end if;
end $$;
