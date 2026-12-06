-- Migration 037: the Analytics screen is counted by the database (G2-58).
--
-- What it does: adds public.goo_analytics_report(...) — one call that returns
-- every number of /goo-studio/analytics for a time range as a single JSON
-- object: totals, chart buckets, top lists, Web Vitals p75, funnel, session
-- windows, search queries and page views per hour.
--
-- Why: GET /api/admin/analytics read the raw rows of page_views, web_vitals
-- and analytics_events 1000 at a time and counted them in Node — 115 requests
-- and 11.5 MB for 7 days, more with every visit (report G2-03, point 5). With
-- this function the screen makes 4 requests whatever the traffic.
--
-- Without it: the route falls back to the old row-by-row reading, so the
-- screen still works, only slowly.
--
-- Read-only. Changes no data. Idempotent: create or replace, same signature.
--
-- The numbers match the old in-Node counting rule for rule:
--   * p75 is the element at index floor(0.75 · n) of the sorted values
--     (not percentile_disc, which picks ceil(0.75 · n) − 1);
--   * a referrer becomes its host without "www."; empty → "direct";
--   * ties in top lists go to the key seen most recently;
--   * search queries come back raw (trimmed and lower-cased in Node, as before,
--     so the text rules are JavaScript's, not the database locale's);
--   * page views come back per UTC hour; Node puts them on the Kyiv
--     weekday × hour map, because databases name the zone differently
--     ('Europe/Kyiv' or the old 'Europe/Kiev', depending on their tzdata).

create or replace function public.goo_analytics_report(
  p_since      timestamptz,  -- range start, inclusive
  p_until      timestamptz,  -- range end, exclusive
  p_prev_since timestamptz,  -- start of the previous range of the same length
  p_now        timestamptz,  -- "now" for the online and 24h/7d/30d windows
  p_hourly     boolean       -- chart buckets: UTC hours (24h) or UTC days
)
returns jsonb
language sql
stable
set search_path = public
as $$
with pv as materialized (
  select
    id, ts, session_id, nullif(user_id, '') as user_id, path, utm_source,
    coalesce(country, 'Unknown') as country,
    coalesce(device,  'unknown') as device,
    coalesce(browser, 'unknown') as browser,
    load_ms,
    -- As new URL(referrer).hostname: http(s) may skip the slashes, other
    -- schemes without "//" (about:blank) have no host and are left out.
    case
      when referrer is null or referrer = '' then 'direct'
      when referrer ~* '^(https?|wss?|ftp):|^[a-z][a-z0-9+.-]*://' then regexp_replace(
        lower(substring(referrer from '(?i)^(?:(?:https?|wss?|ftp):/*|[a-z][a-z0-9+.-]*://)(?:[^/?#@]*@)?(\[[^\]]*\]|[^/?#:]*)')),
        '^www\.', '')
      when referrer ~* '^[a-z][a-z0-9+.-]*:' then ''
      else 'direct'
    end as ref_host,
    substring(path from '^/product/([^/?#]+)') as product_key,
    substring(path from '^/outfit/([^/?#]+)')  as outfit_key
  from page_views
  where ts >= p_since and ts < p_until
),
ev as materialized (
  select id, ts, session_id, event, props
  from analytics_events
  where ts >= p_since and ts < p_until
),
load_p75 as (
  select load_ms
  from (
    select load_ms, row_number() over (order by load_ms) as rn, count(*) over () as n
    from pv where load_ms is not null
  ) s
  where rn = least(n, floor(0.75 * n)::bigint + 1)
),
vitals as (
  select metric, value, rn, n
  from (
    select metric, value,
           row_number() over (partition by metric order by value) as rn,
           count(*) over (partition by metric) as n
    from web_vitals
    where ts >= p_since and ts < p_until
  ) s
  where rn = least(n, floor(0.75 * n)::bigint + 1)
),
tops as (
  select 'referrers' as kind, ref_host as k, count(*) as n, max(ts) as last, max(id) as lid
    from pv where ref_host <> '' group by ref_host
  union all
  select 'utmSources', utm_source, count(*), max(ts), max(id)
    from pv where utm_source <> '' group by utm_source
  union all
  select 'devices', device, count(*), max(ts), max(id) from pv group by device
  union all
  select 'browsers', browser, count(*), max(ts), max(id) from pv group by browser
  union all
  select 'countries', country, count(*), max(ts), max(id) from pv group by country
  union all
  select 'topProducts', product_key, count(*), max(ts), max(id)
    from pv where product_key is not null group by product_key
  union all
  select 'topOutfits', outfit_key, count(*), max(ts), max(id)
    from pv where outfit_key is not null group by outfit_key
),
ranked as (
  select kind, k, n,
         row_number() over (partition by kind order by n desc, last desc, lid desc) as rn
  from tops
),
month as (
  select ts, session_id from page_views
  where ts >= p_now - interval '30 days' and ts < p_until
)
select jsonb_build_object(
  'pageViews',     (select count(*) from pv),
  'sessions',      (select count(distinct session_id) from pv),
  'signedInUsers', (select count(distinct user_id) from pv),
  'avgLoadMs',     (select round(avg(load_ms)) from pv),
  'p75LoadMs',     (select load_ms from load_p75),
  'prevSessions',  (select count(distinct session_id) from page_views
                     where ts >= p_prev_since and ts < p_since),
  'onlineNow',     (select count(distinct session_id) from page_views
                     where ts >= p_now - interval '5 minutes' and ts < p_until),
  'timeseries', coalesce((
    select jsonb_agg(jsonb_build_object('bucket', b, 'views', views, 'sessions', sessions))
    from (
      select to_char(ts at time zone 'UTC', case when p_hourly then 'YYYY-MM-DD"T"HH24":00"' else 'YYYY-MM-DD' end) as b,
             count(*) as views, count(distinct session_id) as sessions
      from pv group by 1
    ) t
  ), '[]'::jsonb),
  'topPages', coalesce((
    select jsonb_agg(jsonb_build_object('path', path, 'views', views, 'avgLoadMs', avg_load) order by views desc, last desc, lid desc)
    from (
      select path, count(*) as views, round(avg(load_ms)) as avg_load, max(ts) as last, max(id) as lid
      from pv group by path
      order by views desc, last desc, lid desc
      limit 15
    ) t
  ), '[]'::jsonb),
  'tops', coalesce((
    select jsonb_object_agg(kind, items)
    from (
      select kind, jsonb_agg(jsonb_build_object('key', k, 'count', n) order by rn) as items
      from ranked
      where rn <= case when kind in ('devices', 'browsers') then 5 else 10 end
      group by kind
    ) t
  ), '{}'::jsonb),
  'vitals', coalesce((
    select jsonb_agg(jsonb_build_object('metric', metric, 'p75', value, 'samples', n))
    from vitals
  ), '[]'::jsonb),
  'events', coalesce((
    select jsonb_agg(jsonb_build_object('event', event, 'count', n) order by n desc, last desc, lid desc)
    from (select event, count(*) as n, max(ts) as last, max(id) as lid from ev group by event) t
  ), '[]'::jsonb),
  'productSessions',  (select count(distinct session_id) from pv where path ~ '^/product/'),
  'saveSessions',     (select count(distinct session_id) from ev where event = 'save_outfit'),
  'generateSessions', (select count(distinct session_id) from ev where event = 'generate_success'),
  'sessionWindows', (
    select jsonb_build_object(
      'last24h', count(distinct session_id) filter (where ts >= p_now - interval '1 day'),
      'last7d',  count(distinct session_id) filter (where ts >= p_now - interval '7 days'),
      'last30d', count(distinct session_id))
    from month
  ),
  'searchQueries', coalesce((
    select jsonb_agg(jsonb_build_object('query', q, 'count', n, 'last', last) order by n desc, last desc)
    from (
      select props ->> 'query' as q, count(*) as n, max(ts) as last
      from ev
      where event = 'search' and jsonb_typeof(props -> 'query') = 'string'
      group by 1
    ) t
  ), '[]'::jsonb),
  'viewsByHour', coalesce((
    select jsonb_object_agg(h, n)
    from (
      select to_char(ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24') as h, count(*) as n
      from pv group by 1
    ) t
  ), '{}'::jsonb)
);
$$;

-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. Visit data is for admins only, so only the service role keeps it.
revoke all on function public.goo_analytics_report(timestamptz, timestamptz, timestamptz, timestamptz, boolean) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_analytics_report(timestamptz, timestamptz, timestamptz, timestamptz, boolean) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_analytics_report(timestamptz, timestamptz, timestamptz, timestamptz, boolean) to service_role;
  end if;
end $$;
