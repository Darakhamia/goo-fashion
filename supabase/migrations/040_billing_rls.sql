-- Migration 040: row level security on subscriptions, billing_events and
-- pending_looks (G2-60).
--
-- On production these three tables were made by the root files
-- supabase-migration-subscriptions.sql, supabase-migration-billing-events.sql
-- and the old pending_looks script, none of which turned RLS on. 000_baseline
-- turns it on only when it creates the table itself, so on production it did
-- nothing here. Without RLS, anyone holding the project's public anon key can
-- read these tables through the REST API — subscriptions holds card tokens.
--
-- What it does: enables RLS on the three tables. No policy is added, so the
-- anon and authenticated roles see 0 rows. The site is not affected: every
-- query to these tables goes through src/lib/supabase.ts, the only client in
-- the code, which uses the service role key, and the service role bypasses RLS.
--
-- Changes no data. Idempotent: enabling RLS that is already on is a no-op.

alter table if exists public.subscriptions  enable row level security;
alter table if exists public.billing_events enable row level security;
alter table if exists public.pending_looks  enable row level security;
