-- Migration 041: small answers are counted by the database (G2-57).
--
-- What it does: adds read-only functions that answer with the few kilobytes a
-- screen or page actually shows, counted in the database:
--
--   * goo_retailer_domains()      — Retailers: every shop domain the catalogue
--                                   links to, with product counts and names.
--   * goo_subcategory_counts()    — Categories: products per subcategory label,
--                                   and per category value still without one.
--   * goo_listed_brand_counts()   — the "Generate with AI" form: brands, most
--                                   pieces first.
--   * goo_landing_facets()        — brand and category pages, /brands and the
--                                   sitemap: how many pieces each brand ×
--                                   category × subcategory has, and when the
--                                   newest of them changed.
--   * goo_landing_page(...)       — one brand or category page: its products,
--                                   their other colours, and the numbers its
--                                   opening text quotes.
--   * goo_sitemap_products()      — sitemap.xml and /sitemap-page: id, name,
--                                   brand, date and photos of every piece.
--   * goo_listed_products()       — helper for the ones above.
--
-- Why: each of these answers read the whole catalogue first — 18 requests and
-- up to 32 MB from the database for an answer of 4–6 KB (report G2-03, points
-- 4 and 8). With these functions each is one or two requests.
--
-- Without it: every caller falls back to the old whole-catalogue read, so all
-- pages keep working, only slowly.
--
-- Read-only. Changes no data. Idempotent: create or replace, signatures new.
--
-- "Listed" products are what the storefront lists: a product without a colour
-- group, and one product per colour group — the one marked primary, else the
-- newest (the same rule as groupVariants in src/lib/data/db.ts). Text rules —
-- trimming, slugs, sorting names — stay in Node, so results match what the
-- whole-catalogue code computed (checked on the db-speed stand by
-- scripts/db-speed/small-answers-compare.mjs).

-- ── Listed products ─────────────────────────────────────────────────────────

create or replace function public.goo_listed_products()
returns setof public.products
language sql
stable
set search_path = public
as $$
  with ranked as (
    select p.id,
           row_number() over (
             partition by p.variant_group_id
             order by (p.is_group_primary is true) desc, p.created_at desc
           ) as rn
    from products p
    where p.variant_group_id is not null
  )
  select p.*
  from products p
  where p.variant_group_id is null
     or p.id in (select id from ranked where rn = 1)
$$;

-- ── Host of a link ──────────────────────────────────────────────────────────
-- The host as new URL(link).hostname would give it, lower-cased, without a
-- leading "www." or a trailing dot: what domainFromUrl() in
-- src/lib/server/retailer-domains.ts makes of a link. Null when the link has
-- no "scheme://" — new URL() rejects those, and the domain list skips them.

create or replace function public.goo_link_host(link text)
returns text
language sql
immutable
set search_path = public
as $$
  -- scheme://[user:password@]host[:port]… → host, then without "www." and a trailing dot.
  select nullif(
    regexp_replace(
      substring(lower(btrim(link)) from '^[a-z][a-z0-9+.-]*://(?:[^/?#]*@)?([^/?#:]*)'),
      '^www\.|\.$', '', 'g'),
    '')
$$;

-- ── Retailers ───────────────────────────────────────────────────────────────
-- Per domain: products with at least one link to it, the three names its links
-- carry most (ties: the one seen first, reading products in id order and links
-- in their order), and links flagged as the brand's own shop. Domains most
-- products first, ties by first seen — the order the old scan produced.

create or replace function public.goo_retailer_domains()
returns jsonb
language sql
stable
-- The planner guesses 100 rows per JSON array and would spend half a second
-- compiling (JIT) a query that runs in a tenth of that.
set jit = off
set search_path = public
as $$
  with links as (
    select p.id as product_id, row_number() over (order by p.id, e.ord) as seq,
           goo_link_host(e.link->>'url') as domain,
           regexp_replace(coalesce(e.link->>'name', ''), '^\s+|\s+$', '', 'g') as name,
           (e.link->'isOfficial') = 'true'::jsonb as official
    from products p
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(p.retailers) = 'array' then p.retailers else '[]'::jsonb end
    ) with ordinality as e(link, ord)
  ),
  ok as (select * from links where domain is not null),
  per_product as (
    select domain, product_id, count(*) filter (where official) as official, min(seq) as first_seen
    from ok group by domain, product_id
  ),
  domains as (
    select domain, count(*) as products, sum(official) as official, min(first_seen) as first_seen
    from per_product group by domain
  ),
  names as (
    select domain, name, count(*) as n,
           min(seq) as first_seen
    from ok where name <> '' group by domain, name
  ),
  top_names as (
    select domain, jsonb_agg(name order by n desc, first_seen) as names
    from (
      select *, row_number() over (partition by domain order by n desc, first_seen) as rn from names
    ) t
    where rn <= 3
    group by domain
  )
  select jsonb_build_object(
    'scanned', (select count(*) from products),
    'domains', coalesce((
      select jsonb_agg(jsonb_build_object(
               'domain', d.domain,
               'productCount', d.products,
               'currentNames', coalesce(t.names, '[]'::jsonb),
               'officialCount', d.official)
             order by d.products desc, d.first_seen)
      from domains d left join top_names t using (domain)
    ), '[]'::jsonb)
  )
$$;

-- ── Categories ──────────────────────────────────────────────────────────────

create or replace function public.goo_subcategory_counts()
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'byLabel', coalesce((
      select jsonb_object_agg(subcategory, n)
      from (select subcategory, count(*) as n from products
            where coalesce(subcategory, '') <> '' group by subcategory) t
    ), '{}'::jsonb),
    'unassignedByCategory', coalesce((
      select jsonb_object_agg(category, n)
      from (select category, count(*) as n from products
            where coalesce(subcategory, '') = '' and coalesce(category, '') <> '' group by category) t
    ), '{}'::jsonb)
  )
$$;

-- ── AI outfits form ─────────────────────────────────────────────────────────

create or replace function public.goo_listed_brand_counts()
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_array(brand, n)), '[]'::jsonb)
  from (select brand, count(*) as n from goo_listed_products()
        where coalesce(brand, '') <> '' group by brand) t
$$;

-- ── Landing pages ───────────────────────────────────────────────────────────
-- [brand, category, subcategory, pieces, newest updated_at] per combination.

create or replace function public.goo_landing_facets()
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_array(brand, category, subcategory, n, changed)), '[]'::jsonb)
  from (
    select brand, category, subcategory, count(*) as n,
           max(coalesce(updated_at, created_at)) as changed
    from goo_listed_products()
    group by brand, category, subcategory
  ) t
$$;

-- One page. p_brands: the brand spellings it covers (null: any brand).
-- p_pairs: the [category, subcategory] combinations it covers (null: any).
-- p_limit: how many products to send (null: all). Products newest first.
-- The numbers are over every product the page covers, not only those sent:
--   count; low / high price as [price, currency] (the cheapest and dearest
--   priced piece, newest first among equals); cover — the newest piece with a
--   photo; stores — [brand, name, host, official, pieces] of each piece's first
--   shop link (Node names the shop: it may rename one, see normalizeRetailers);
--   genders — [gender, pieces].
-- siblings: every colour of the colour groups among the products sent.

create or replace function public.goo_landing_page(p_brands text[], p_pairs jsonb, p_limit integer)
returns jsonb
language sql
stable
-- The planner guesses 100 rows per JSON array and would spend half a second
-- compiling (JIT) a query that runs in a tenth of that.
set jit = off
set search_path = public
as $$
  with page as (
    select p.* from goo_listed_products() p
    where (p_brands is null or p.brand = any(p_brands))
      and (p_pairs is null or exists (
            select 1 from jsonb_array_elements(p_pairs) x
            where (x->>0) is not distinct from p.category
              and (x->>1) is not distinct from p.subcategory))
  ),
  sent as (
    select * from page
    order by created_at desc, name
    limit p_limit
  ),
  first_shop as (
    select brand,
           case when jsonb_typeof(retailers) = 'array' then retailers->0 end as shop
    from page
  )
  select jsonb_build_object(
    'count', (select count(*) from page),
    'products', coalesce((select jsonb_agg(to_jsonb(s) - 'embedding' order by s.created_at desc, s.name) from sent s), '[]'::jsonb),
    'siblings', coalesce((
      select jsonb_agg(to_jsonb(m) - 'embedding' order by m.created_at desc)
      from products m
      where m.variant_group_id in (select variant_group_id from sent where variant_group_id is not null)
    ), '[]'::jsonb),
    'low', (select jsonb_build_array(price_min, currency) from page where price_min > 0
            order by price_min, created_at desc, name limit 1),
    'high', (select jsonb_build_array(coalesce(nullif(price_max, 0), price_min), currency) from page where price_min > 0
             order by coalesce(nullif(price_max, 0), price_min) desc, created_at desc, name limit 1),
    'cover', (select jsonb_build_object('name', name, 'imageUrl', image_url) from page
              where coalesce(image_url, '') <> '' order by created_at desc, name limit 1),
    'stores', coalesce((
      select jsonb_agg(jsonb_build_array(brand, name, host, official, n))
      from (
        select brand, shop->>'name' as name, goo_link_host(shop->>'url') as host,
               (shop->'isOfficial') = 'true'::jsonb as official, count(*) as n
        from first_shop where shop is not null
        group by 1, 2, 3, 4
      ) t
    ), '[]'::jsonb),
    'genders', coalesce((
      select jsonb_agg(jsonb_build_array(gender, n))
      from (select gender, count(*) as n from page where gender is not null group by gender) t
    ), '[]'::jsonb)
  )
$$;

-- ── Sitemaps ────────────────────────────────────────────────────────────────
-- [id, name, brand, changed, photos] per listed piece, newest first. Photos as
-- the sitemap takes them: the gallery when there is one, else the main photo;
-- only http(s) links, at most five.

create or replace function public.goo_sitemap_products()
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_array(
           p.id, p.name, p.brand, coalesce(p.updated_at, p.created_at),
           to_jsonb(array(
             select u from unnest(
               case when cardinality(p.images) > 0 then p.images
                    when coalesce(p.image_url, '') <> '' then array[p.image_url]
                    else '{}'::text[] end
             ) with ordinality as i(u, o)
             where u ~ '^https?://'
             order by o limit 5)))
         order by p.created_at desc), '[]'::jsonb)
  from goo_listed_products() p
$$;

-- ── Access ──────────────────────────────────────────────────────────────────
-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. Only the server calls these, with the service role.
do $$
declare
  f text;
  r text;
begin
  foreach f in array array[
    'public.goo_listed_products()',
    'public.goo_link_host(text)',
    'public.goo_retailer_domains()',
    'public.goo_subcategory_counts()',
    'public.goo_listed_brand_counts()',
    'public.goo_landing_facets()',
    'public.goo_landing_page(text[], jsonb, integer)',
    'public.goo_sitemap_products()'
  ] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated'] loop
      if exists (select 1 from pg_roles where rolname = r) then
        execute format('revoke all on function %s from %I', f, r);
      end if;
    end loop;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;
