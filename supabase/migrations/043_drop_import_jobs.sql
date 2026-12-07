-- Migration 043: drop the unused import_jobs table (G2-66).
--
-- What it does: removes public.import_jobs together with its index
-- (import_jobs_created_at_idx goes with the table).
--
-- Why: migration 004 created it for the old "import a product by link"
-- parser. That parser is gone; nothing in the site, scripts or other
-- migrations reads or writes the table. On prod it still holds ~970 rows
-- (752 kB) of old import history.
--
-- Data: this DELETES those rows. David approved on 2026-12-07, knowing about
-- the 970 rows: "история старого импорта не нужна" — drop, no copy.
--
-- What breaks without it: nothing; the table just stays as dead weight.
-- Idempotent: "if exists" makes a second run a no-op.

drop table if exists public.import_jobs;
