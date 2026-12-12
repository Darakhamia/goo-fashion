-- 052_landing_cheapest_cards.sql — G2-110: the cheapest cards of a landing page.
--
-- What: goo_landing_cheapest(p_brands, p_pairs, p_rates, p_limit) — the
-- p_limit products of a brand or category page whose cards show the lowest
-- prices, cheapest first, as product rows (without `embedding`). The price is
-- worked out the way the card works it out (itemPrice in src/lib/price.ts):
-- the cheapest store's own price, or the catalogue price when no store has a
-- real one; a price under $5 is not real (G2-98); offers in different
-- currencies are compared in dollars by p_rates (units of a currency per
-- dollar — the storefront's table, storefrontRates()), and an offer in a
-- currency without a rate never wins.
--
-- Why: "priced from $X" in a page's opening text and meta description came
-- from goo_landing_page_part's `low` — the smallest price_min, the dollar
-- figure the import stored, without the store's own price and without today's
-- rate. It read 1–4 % above the cheapest card (/brands/scuffers/t-shirts $28
-- against $27). The server now takes these few rows and runs the card's own
-- function on them, so the text and the card agree. A page that fits on one
-- screen does not need this: its cards are already in hand.
--
-- Without it: pages that run past one screen keep the old `low`; one-screen
-- pages are right either way.
--
-- Read-only. Changes no data. Idempotent: create or replace, no drop.

create or replace function public.goo_landing_cheapest(p_brands text[], p_pairs jsonb, p_rates jsonb, p_limit integer)
returns jsonb
language sql
stable
set jit = off
set search_path = public
as $$
  with page as (
    -- The cards of the page (goo_landing_page_part's `page`): a piece without
    -- a photo is no card (G2-85).
    select p.* from goo_listed_products() p
    where coalesce(p.image_url, '') <> ''
      and (p_brands is null or p.brand = any(p_brands))
      and (p_pairs is null or exists (
            select 1 from jsonb_array_elements(p_pairs) x
            where (x->>0) is not distinct from p.category
              and (x->>1) is not distinct from p.subcategory))
  ),
  offers as (
    -- Every store offer, its currency as the card reads it (none = USD).
    select pg.id,
           o.amount,
           o.cur,
           case when o.cur = 'USD' then o.amount
                when (p_rates->>o.cur) ~ '^[0-9.]+$' and (p_rates->>o.cur)::numeric > 0
                  then o.amount / (p_rates->>o.cur)::numeric
           end as usd
    from page pg
    cross join lateral (
      select case when jsonb_typeof(r->'price') = 'number' then (r->>'price')::numeric
                  when (r->>'price') ~ '^[0-9]+(\.[0-9]+)?$' then (r->>'price')::numeric
             end as amount,
             upper(coalesce(nullif(trim(r->>'currency'), ''), 'USD')) as cur
      from jsonb_array_elements(case when jsonb_typeof(pg.retailers) = 'array' then pg.retailers else '[]'::jsonb end) r
    ) o
  ),
  real_offers as (
    -- isRealPrice: above zero; at least $5 when it can be put in dollars; a
    -- currency worth about a dollar without a rate is judged as is.
    select * from offers
    where amount > 0
      and case when usd is not null then usd >= 5
               when cur in ('EUR', 'GBP', 'CHF', 'CAD', 'AUD', 'NZD', 'SGD') then amount >= 5
               else true end
  ),
  by_store as (
    -- cheapest(): one currency — its smallest amount (no rate: not in
    -- dollars, so it cannot be ranked); mixed — the smallest in dollars among
    -- offers that have a rate (none such: the catalogue price).
    select id, count(distinct cur) = 1 as one_cur, min(usd) as usd
    from real_offers
    group by id
  ),
  fallback as (
    -- The catalogue price, when no store has a real one.
    select pg.id,
           case when upper(coalesce(nullif(trim(pg.currency), ''), 'USD')) = 'USD' then pg.price_min
                when (p_rates->>upper(trim(pg.currency))) ~ '^[0-9.]+$' and (p_rates->>upper(trim(pg.currency)))::numeric > 0
                  then pg.price_min / (p_rates->>upper(trim(pg.currency)))::numeric
           end as usd
    from page pg
  ),
  priced as (
    select pg.id,
           case
             when s.id is not null and (s.one_cur or s.usd is not null) then s.usd
             when f.usd >= 5 then f.usd
           end as usd
    from page pg
    left join by_store s on s.id = pg.id
    left join fallback f on f.id = pg.id
  ),
  cheapest as (
    select pg.* from page pg
    join priced pr on pr.id = pg.id
    where pr.usd is not null
    order by pr.usd, pg.created_at desc, pg.name, pg.id
    limit greatest(coalesce(p_limit, 8), 1)
  )
  select coalesce((select jsonb_agg(to_jsonb(c) - 'embedding') from cheapest c), '[]'::jsonb)
$$;

-- ── Access ──────────────────────────────────────────────────────────────────
-- Only the server calls it, with the service role — as 042 and 051.
revoke all on function public.goo_landing_cheapest(text[], jsonb, jsonb, integer) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_landing_cheapest(text[], jsonb, jsonb, integer) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_landing_cheapest(text[], jsonb, jsonb, integer) to service_role;
  end if;
end $$;
