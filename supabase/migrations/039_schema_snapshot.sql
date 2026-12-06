-- Migration 039: the schema check in one query (G2-59).
--
-- Settings → Database schema and the dashboard's "Needs attention" ask the
-- database which optional columns it has and which migrations the deploy has
-- applied. Until now that was one probe per column — `select <column> from
-- <table> limit 1`, about forty of them — plus two reads for the deploy record:
-- 41 requests on every open of Settings (report G2-03, item 7).
--
-- goo_schema_snapshot answers all of it at once from the catalogue:
--
--   * columns  — [table, column] for every column of the tables asked about;
--                a table that is not there simply has none;
--   * applied  — the names in schema_migrations, or null while the table is
--                missing (migration 026 not run yet);
--   * last_run — settings.migrations_last_run as stored by scripts/migrate.mjs,
--                or null.
--
-- Without this function the app falls back to the old probes, so nothing
-- breaks while it is missing. Only the service role may call it.
--
-- Changes no data. Idempotent: safe to re-run.

create or replace function public.goo_schema_snapshot(check_tables text[])
returns jsonb
language plpgsql
stable
set search_path = public, pg_catalog
as $$
declare
  cols     jsonb;
  applied  jsonb := null;
  last_run text  := null;
begin
  select coalesce(jsonb_agg(jsonb_build_array(c.relname, a.attname) order by c.relname, a.attnum), '[]'::jsonb)
    into cols
  from pg_catalog.pg_attribute a
  join pg_catalog.pg_class c on c.oid = a.attrelid
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = any(check_tables)
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and a.attnum > 0
    and not a.attisdropped;

  if to_regclass('public.schema_migrations') is not null then
    execute 'select coalesce(jsonb_agg(name order by name), ''[]''::jsonb) from public.schema_migrations'
      into applied;
  end if;

  -- settings.value is itself one of the checked columns: if it is missing,
  -- there is simply no last run to report.
  if exists (
    select 1
    from pg_catalog.pg_attribute a
    where a.attrelid = to_regclass('public.settings')
      and a.attname = 'value'
      and not a.attisdropped
  ) then
    execute 'select value from public.settings where key = $1'
      into last_run
      using 'migrations_last_run';
  end if;

  return jsonb_build_object('columns', cols, 'applied', applied, 'last_run', last_run);
end;
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. The schema is the admin's business: only the service role keeps it.
revoke all on function public.goo_schema_snapshot(text[]) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_schema_snapshot(text[]) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_schema_snapshot(text[]) to service_role;
  end if;
end $$;

notify pgrst, 'reload schema';
