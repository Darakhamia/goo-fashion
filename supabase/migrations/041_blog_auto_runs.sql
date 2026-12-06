-- Migration 041: log of automatic Journal article runs (G2-29).
--
-- What it does: creates blog_auto_runs, one row per call of the article cron
-- (GET /api/blog/cron/draft): which topic it took, the draft it saved, the
-- model, tokens and the price of the run in dollars, or why nothing was saved.
--
-- Why: the task asks to record what each article costs, and the cron reads
-- this table to keep to 5 drafts a month and to stop retrying a topic that
-- failed twice.
--
-- Without it: drafts are still written (the code survives a missing table),
-- but the cost is not recorded and the monthly limit rests on the schedule
-- alone.
--
-- Changes no data. Idempotent. RLS on, no policies: only the server (service
-- role) reads and writes it.

create table if not exists public.blog_auto_runs (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  topic_slug     text,
  post_id        uuid references public.blog_posts(id) on delete set null,
  -- drafted | dry | failed | skipped
  status         text not null,
  model          text,
  input_tokens   integer not null default 0,
  output_tokens  integer not null default 0,
  cost_usd       numeric(10, 6) not null default 0,
  detail         text
);

create index if not exists blog_auto_runs_created_at_idx on public.blog_auto_runs (created_at desc);
create index if not exists blog_auto_runs_topic_slug_idx on public.blog_auto_runs (topic_slug);

alter table public.blog_auto_runs enable row level security;
