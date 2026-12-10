-- 051_landing_page_offset.sql — G2-97: a landing page's products, one page at a time.
--
-- What: goo_landing_page_part(p_brands, p_pairs, p_limit, p_offset) — the same
-- answer as goo_landing_page (042, with 050's real-price range: price_min >= 5),
-- but its products start at p_offset.
-- goo_landing_page(3 args) stays, now a call of the new one with offset 0.
-- The order gains `id` as the last tie-break, so the pages split the products
-- the same way on every request: none twice, none left out.
--
-- Why: a brand page listed every product of the brand — /brands/new-rock was
-- 66 MB of HTML with 2 803 cards. Brand and category pages now show 96 products
-- and link to ?page=2, ?page=3… Page N needs products 96·(N−1)+1 … 96·N.
--
-- Without it: page 1 works as before; page N falls back to goo_landing_page with
-- a limit of 96·N and drops the first 96·(N−1) in Node — correct, only heavier.
--
-- Read-only. Changes no data. Idempotent: create or replace, no drop.

create or replace function public.goo_landing_page_part(p_brands text[], p_pairs jsonb, p_limit integer, p_offset integer)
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
    order by created_at desc, name, id
    limit p_limit
    offset greatest(coalesce(p_offset, 0), 0)
  ),
  first_shop as (
    select brand,
           case when jsonb_typeof(retailers) = 'array' then retailers->0 end as shop
    from page
  )
  select jsonb_build_object(
    'count', (select count(*) from page),
    'products', coalesce((select jsonb_agg(to_jsonb(s) - 'embedding' order by s.created_at desc, s.name, s.id) from sent s), '[]'::jsonb),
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

-- The old name, same signature as in 042: the first page.
create or replace function public.goo_landing_page(p_brands text[], p_pairs jsonb, p_limit integer)
returns jsonb
language sql
stable
set jit = off
set search_path = public
as $$
  select public.goo_landing_page_part(p_brands, p_pairs, p_limit, 0)
$$;

-- ── Access ──────────────────────────────────────────────────────────────────
-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. Only the server calls it, with the service role — as in 042.
revoke all on function public.goo_landing_page_part(text[], jsonb, integer, integer) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.goo_landing_page_part(text[], jsonb, integer, integer) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.goo_landing_page_part(text[], jsonb, integer, integer) to service_role;
  end if;
end $$;
