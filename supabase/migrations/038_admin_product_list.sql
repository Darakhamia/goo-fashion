-- Migration 038: what the admin's Products list needs from the database (G2-54).
--
-- Products in the studio used to read the whole catalogue on every open —
-- 18 requests and 30 MB — and filter it in the browser. It now asks the
-- database for one page (src/lib/server/admin-products.ts). Two things the
-- browser did that a plain PostgREST filter cannot:
--
--   * admin_product_brands() — the brands that have a product, A–Z, for the
--     brand filter. PostgREST has no "distinct"; without this the server reads
--     the brand column of every row, 18 requests again.
--   * colors_text(products) — a product's colours as one string. PostgREST
--     cannot run a regex over an array, and "Not in English" looks for a
--     Cyrillic letter in the colours too. As a computed field it can be
--     filtered like a column: `colors_text=match.[А-Яа-я…]`.
--
-- Read-only: no table or row changes. Without it the list still works — the
-- brand list comes the slow way, and "Not in English" leaves colours out.

create or replace function public.admin_product_brands()
returns table (brand text)
language sql
stable
as $$
  select distinct p.brand
  from public.products p
  where coalesce(btrim(p.brand), '') <> ''
  order by 1
$$;

create or replace function public.colors_text(public.products)
returns text
language sql
immutable
as $$
  select array_to_string($1.colors, ' ')
$$;

grant execute on function public.admin_product_brands() to service_role;
grant execute on function public.colors_text(public.products) to service_role;

notify pgrst, 'reload schema';
