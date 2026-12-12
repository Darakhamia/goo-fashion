-- 053_photo_checks.sql — G2-125: which shop photos are gone, kept across restarts.
--
-- What: a table photo_checks (url, gone, checked_at). The site checks the
-- photos that still point at a shop's CDN in the background and hides a piece
-- whose only photo the shop has deleted (G2-85, src/lib/data/photo-check.ts).
-- It writes here each photo found gone, and each photo found back, and reads
-- the gone ones once when a server process starts.
--
-- Why: the answers lived only in the server's memory. After every deploy or
-- restart the site counted those pieces again for the first minutes — until
-- the background check came round to them — and the pages cached in that
-- window kept the higher count: on 12.12 /c/tops and /browse?cat=tops said
-- 3,578 pieces right after the deploy while the catalogue said 3,575.
--
-- Without it: as before — the site works, and for some minutes after a
-- restart it counts and shows (as blank tiles) the pieces with a deleted photo.
--
-- Adds a table only; changes no data. Idempotent. Only the server's service
-- role uses it: RLS on, no policies.

create table if not exists public.photo_checks (
  url text primary key,
  gone boolean not null,
  checked_at timestamptz not null default now()
);

create index if not exists photo_checks_gone_idx on public.photo_checks (gone) where gone;

alter table public.photo_checks enable row level security;
