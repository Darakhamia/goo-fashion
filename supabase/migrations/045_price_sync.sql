-- Migration 045: the daily price check (G2-74).
--
-- What it does:
--   * products.price_checked_at — when the price check last looked at the
--     product's store pages. The check takes the longest-unchecked first.
--   * products.price_review — store prices the check found but did not apply,
--     because they differ from ours by more than half: a list of
--     {url, store, old, new, currency, change, at}.
--     Null when there is nothing to look at. The dashboard counts these and
--     Products → "Price to check" lists them.
--   * price_changes — the journal: one row per price the check changed or held
--     (not for prices that were the same).
--
-- Why: G2-36 measured 85 of 180 catalogue prices no longer matching the store.
-- Prices were only ever read once, at collection.
--
-- Without it: the price check answers "migration 045 is missing" and changes
-- nothing; the rest of the site works as before.
--
-- Idempotent: if not exists. Adds columns and a table, changes no data.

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
  -- 'changed' (applied) or 'big_change' (held).
  reason      text        not null,
  checked_at  timestamptz not null default now()
);

create index if not exists price_changes_checked_at_idx on public.price_changes (checked_at desc);
create index if not exists price_changes_product_idx on public.price_changes (product_id);

-- No public policy: read and written through the service role only.
alter table public.price_changes enable row level security;
