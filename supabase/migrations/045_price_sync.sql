-- Migration 045: the daily price check (G2-74).
--
-- What it does:
--   * products.price_checked_at — when the price check last looked at the
--     product's store pages. The check takes the longest-unchecked first.
--   * products.price_review — store prices the check found but did not apply
--     (moved by more than half, a person's own price, nothing stored to
--     compare with): a list of {url, store, old, new, currency, change,
--     reason, at}.
--     Null when there is nothing to look at. The dashboard counts these and
--     Products → "Price to check" lists them.
--   * price_changes — the journal: one row per price the check changed or held
--     (not for prices that were the same), and one per store price a person
--     changed in the editor (reason 'manual').
--   * goo_touch_updated_at() (from 027) also leaves out price_checked_at and
--     price_review: the daily check touches every product, and that is no edit
--     — neither for the sitemap's lastmod nor for the check's own guard
--     against overwriting a newer edit, which compares updated_at.
--
-- Why: G2-36 measured 85 of 180 catalogue prices no longer matching the store.
-- Prices were only ever read once, at collection.
--
-- Without it: the price check answers "migration 045 is missing" and changes
-- nothing; the rest of the site works as before.
--
-- Idempotent: if not exists, create or replace. Adds columns and a table,
-- changes no data.

alter table public.products add column if not exists price_checked_at timestamptz;
alter table public.products add column if not exists price_review jsonb;

create index if not exists products_price_checked_at_idx
  on public.products (price_checked_at asc nulls first);
create index if not exists products_price_review_idx
  on public.products ((price_review is not null)) where price_review is not null;

create table if not exists public.price_changes (
  id          bigint      generated always as identity primary key,
  product_id  text        not null references public.products (id) on delete cascade,
  url         text        not null,
  store       text,
  old_price   numeric,
  new_price   numeric,
  currency    text,
  -- true: written to the product; false: held for a person (price_review).
  applied     boolean     not null,
  -- Applied: 'changed' (by the check), 'manual' (a person in the editor).
  -- Held: 'big_change', 'drift', 'no_stored_price', 'manual_price'.
  reason      text        not null,
  checked_at  timestamptz not null default now()
);

create index if not exists price_changes_checked_at_idx on public.price_changes (checked_at desc);
create index if not exists price_changes_product_idx on public.price_changes (product_id, url);

-- No public policy: read and written through the service role only.
alter table public.price_changes enable row level security;

-- The same function as 027, two bookkeeping columns more left out.
create or replace function public.goo_touch_updated_at()
returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - 'updated_at' - 'embedding' - 'catalogue_fingerprint' - 'catalogue_checked_at'
        - 'price_checked_at' - 'price_review')
     is distinct from
     (to_jsonb(old) - 'updated_at' - 'embedding' - 'catalogue_fingerprint' - 'catalogue_checked_at'
        - 'price_checked_at' - 'price_review') then
    new.updated_at := now();
  end if;
  return new;
end;
$$;
