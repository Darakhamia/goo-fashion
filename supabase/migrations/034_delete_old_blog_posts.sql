-- Migration 034: delete the old Journal articles (G2-12).
--
-- The articles written before GOO 2.0 are weak, carry no SEO and are not
-- indexed. David, 2026-12-05: "they can all be deleted". New articles will be
-- written by the pipeline of G2-28/G2-29, into an empty Journal.
--
-- What it does:
--   1. copies every article created before 2026-12-07 into
--      public.blog_posts_deleted_2026_12 — the spare copy that lets the
--      decision be undone, and the list /blog/<slug> reads to send an old
--      address to the Journal instead of answering 404;
--   2. deletes those articles from public.blog_posts.
--
-- Without it the old articles stay in the Journal and in the sitemap.
--
-- CHANGES DATA: deletes rows of blog_posts. Approved by David on 2026-12-05
-- (roadmap, task G2-12). To undo:
--   insert into public.blog_posts
--   select id, slug, title, … from public.blog_posts_deleted_2026_12;
--
-- Idempotent: a second run copies nothing new (on conflict do nothing) and
-- finds nothing to delete. Articles created on or after 2026-12-07 are never
-- touched.

create table if not exists public.blog_posts_deleted_2026_12 (
  like public.blog_posts including defaults,
  deleted_at timestamptz not null default now(),
  primary key (id)
);

create index if not exists blog_posts_deleted_2026_12_slug_idx
  on public.blog_posts_deleted_2026_12 (slug);

-- Same as blog_posts: only the server (service role) reads it.
alter table public.blog_posts_deleted_2026_12 enable row level security;

-- deleted_at is the last column and takes its default.
insert into public.blog_posts_deleted_2026_12
select *
from public.blog_posts
where created_at < timestamptz '2026-12-07 00:00:00+00'
on conflict (id) do nothing;

-- Only what is safely in the spare table goes.
delete from public.blog_posts p
where p.created_at < timestamptz '2026-12-07 00:00:00+00'
  and exists (
    select 1 from public.blog_posts_deleted_2026_12 d where d.id = p.id
  );
