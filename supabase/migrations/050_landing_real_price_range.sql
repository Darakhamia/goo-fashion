-- Migration 050: a landing page's price range skips prices that are not real (G2-98).
--
-- goo_landing_page (042) gives the cheapest and dearest piece of a category or
-- brand page, and the page's text quotes them: "…, priced from $2 to $4,800".
-- The $2 was never a price. Goat sends "€1.407" for €1,407 and some stores
-- send 0; the import stored those as price_min 1.58, 2.69 and so on. The
-- storefront now treats anything under $5 as no price (src/lib/price.ts,
-- MIN_REAL_PRICE_USD), and the page text must agree: the range starts at the
-- cheapest piece with a real price.
--
-- The function is the same as 042's except "price_min > 0" → "price_min >= 5"
-- in 'low' and 'high'. Same arguments, so create or replace swaps it in place
-- and keeps 042's grants. Without this migration the text can still quote a
-- $2 piece; nothing else breaks.
--
-- Changes no data. Idempotent: safe to re-run.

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
    'low', (select jsonb_build_array(price_min, currency) from page where price_min >= 5
            order by price_min, created_at desc, name limit 1),
    'high', (select jsonb_build_array(coalesce(nullif(price_max, 0), price_min), currency) from page where price_min >= 5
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
