-- Migration 044: remembered removed products, so their addresses lead somewhere (G2-72).
--
-- What it does:
--   * removed_products — one row per product that was deleted or merged into
--     another: its id, name, brand, category and, for a merge, the product it
--     was merged into. The product API writes a row on every delete.
--   * Fills the table from the admin journal (admin_audit_log): every
--     `products.deleted` entry (id, name, brand) and every product removed by a
--     `products.duplicates_merged` entry (id, name, the kept product). Only
--     inserts; the journal and the products are only read.
--   * goo_removed_product_redirects() — for each remembered product that is
--     not in the catalogue again, where its address should lead: the product it
--     was merged into if that one is still there, else its brand if the brand
--     still has products, else its category page if the category still has
--     products. Nothing left → the site answers 410 "gone for good".
--
-- Why: deleting a product erased the row, and /product/<id> answered 404
-- forever. Search Console counted 1 162 such addresses (G2-43); links to them
-- and their history in Google were lost for nothing.
--
-- Without it: /product/<id> of a removed product answers 404, as before.
--
-- Idempotent: if not exists, create or replace, on conflict do nothing.
-- Changes no existing data.

create table if not exists public.removed_products (
  id            text        primary key,
  name          text,
  brand         text,
  category      text,
  subcategory   text,
  -- The category page the product was listed on (/c/<group>[/<sub>]), worked
  -- out from the category tree when it was deleted. Null for journal rows.
  category_path text,
  -- The product a duplicate was merged into.
  merged_into   text,
  -- 'deleted' or 'merged'.
  reason        text        not null default 'deleted',
  removed_at    timestamptz not null default now()
);

-- No public policy: read and written through the service role only.
alter table public.removed_products enable row level security;

-- ── From the journal ────────────────────────────────────────────────────────

-- Merges first: a merged row knows where it leads, a later plain delete of the
-- same id (should there be one) adds nothing.
insert into public.removed_products (id, name, merged_into, reason, removed_at)
select distinct on (r->>'id')
       r->>'id', nullif(trim(r->>'name'), ''), l.target_id, 'merged', l.created_at
from public.admin_audit_log l
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(l.metadata->'removed') = 'array' then l.metadata->'removed' else '[]'::jsonb end
) r
where l.action = 'products.duplicates_merged'
  and coalesce(r->>'id', '') <> ''
  and not exists (select 1 from public.products p where p.id = r->>'id')
order by r->>'id', l.created_at desc
on conflict (id) do nothing;

insert into public.removed_products (id, name, brand, reason, removed_at)
select distinct on (l.target_id)
       l.target_id, nullif(trim(l.metadata->>'name'), ''), nullif(trim(l.metadata->>'brand'), ''),
       'deleted', l.created_at
from public.admin_audit_log l
where l.action = 'products.deleted'
  and coalesce(l.target_id, '') <> ''
  and not exists (select 1 from public.products p where p.id = l.target_id)
order by l.target_id, l.created_at desc
on conflict (id) do nothing;

-- ── Where each address leads ────────────────────────────────────────────────
-- One element per remembered product that is not in the catalogue again:
-- {id, product_id, brand, category_path}. Each field is set only when its page
-- still has something to show; the site picks the first one set, in this
-- order: product_id, brand, category_path. A product merged into one that was
-- later removed too takes that one's brand. Brands are compared trimmed, as
-- the rest of the code compares them.
--
-- One jsonb array, not a set of rows: PostgREST caps a set at 1 000 rows and
-- cuts the rest without a word, and there are more removed products than that.

create or replace function public.goo_removed_product_redirects()
returns jsonb
language sql
stable
set search_path = public
as $$
  with live_brands as (
    select distinct btrim(p.brand) as brand from products p where nullif(btrim(p.brand), '') is not null
  ),
  live_categories as (
    select distinct p.category from products p where p.category is not null
  ),
  gone as (
    select r.id, r.merged_into,
           btrim(coalesce(nullif(btrim(r.brand), ''), m.brand)) as any_brand,
           coalesce(r.category, m.category) as any_category,
           coalesce(r.category_path, m.category_path) as any_category_path
    from removed_products r
    left join removed_products m on m.id = r.merged_into
    where not exists (select 1 from products p where p.id = r.id)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', g.id,
           'product_id', (select p.id from products p where p.id = g.merged_into),
           'brand', (select b.brand from live_brands b where b.brand = g.any_brand),
           'category_path', case when g.any_category_path is not null
                                  and exists (select 1 from live_categories c where c.category = g.any_category)
                                 then g.any_category_path end
         ) order by g.id), '[]'::jsonb)
  from gone g
$$;

-- ── Access ──────────────────────────────────────────────────────────────────
-- Supabase grants EXECUTE on new functions to anon and authenticated by
-- default. Only the server calls this, with the service role.
do $$
declare
  f text := 'public.goo_removed_product_redirects()';
  r text;
begin
  execute format('revoke all on function %s from public', f);
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function %s from %I', f, r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute format('grant execute on function %s to service_role', f);
  end if;
end $$;
