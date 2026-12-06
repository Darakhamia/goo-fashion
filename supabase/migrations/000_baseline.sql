-- Migration 000: the tables the numbered files build on (G2-52).
--
-- The live database was started in the Supabase SQL editor before
-- supabase/migrations existed. What was made there lived only in the root files
-- (supabase-schema.sql, supabase-migration-*.sql), which no deploy runs, or in
-- no file at all: `pending_looks`, `stylist_chats` and `waitlist`. So a new
-- database — a spare copy, a test stand — could not be built from the
-- repository: 004 alters `products`, 008 and 017 alter `pending_looks`, 009
-- alters `user_looks`, 028 and 029 alter `subscriptions`, and the chain stopped
-- at the first of them.
--
-- Why 000 and not the next number: this has to run before 004 and 008. The
-- deploy applies every file it has not recorded, in name order, so on the live
-- database this file simply runs once, at the next deploy, after the others.
--
-- What it does on a new database: creates products, brands, outfits,
-- admin_audit_log, subscriptions, billing_events, user_likes, user_looks,
-- pending_looks, stylist_chats and waitlist as the root files and the code
-- define them, with their indexes, row level security and, for brands, the
-- starting list of names.
--
-- What it does on the live database: nothing. Every table is created only if
-- it is not there, and its indexes, policies and starting rows only together
-- with it. The only statements that touch an existing table are
-- `add column if not exists` for columns the root files added later (colour
-- variants, brand logo) and for outfits.source, which the code writes and no
-- file added: those are already there, or a nullable column without data
-- appears. No update, delete or drop.
--
-- Without it: `migrations apply cleanly` in CI needed the root files and a
-- CI-only stub (scripts/ci/tables-without-migration.sql) to get past 004 and
-- 008, and a database built from the repository lacked stylist_chats and
-- waitlist (the stylist chat history and Waitlist screen failed on it).
--
-- Not covered: Supabase Storage buckets (generated-outfits, brand logos) and
-- Supabase's own roles and grants — those come with a Supabase project.

-- ── Catalogue ────────────────────────────────────────────────────────────────

do $$
begin
  if to_regclass('public.products') is null then
    create table public.products (
      id             text        primary key default gen_random_uuid()::text,
      name           text        not null,
      brand          text        not null default '',
      category       text        not null default '',
      description    text        not null default '',
      image_url      text        not null default '',
      images         text[]      not null default '{}',
      colors         text[]      not null default '{}',
      color_images   jsonb                default null,
      sizes          text[]      not null default '{}',
      material       text        not null default '',
      retailers      jsonb       not null default '[]',
      price_min      numeric     not null default 0,
      price_max      numeric     not null default 0,
      currency       text        not null default 'USD',
      is_new         boolean     not null default false,
      is_saved       boolean     not null default false,
      style_keywords text[]      not null default '{}',
      gender         text                 default null,
      created_at     timestamptz not null default now()
    );
    alter table public.products enable row level security;
    create policy "Public read access" on public.products for select using (true);
    create index products_category_idx   on public.products (category);
    create index products_brand_idx      on public.products (brand);
    create index products_created_at_idx on public.products (created_at desc);
  end if;

  -- Colour variants (supabase-schema.sql, added after the table).
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'products' and column_name = 'variant_group_id'
  ) then
    alter table public.products add column variant_group_id text default null;
    create index if not exists products_variant_group_idx
      on public.products (variant_group_id)
      where variant_group_id is not null;
  end if;
end
$$;

alter table public.products
  add column if not exists color_hex        text    default null,
  add column if not exists is_group_primary boolean default false;

do $$
begin
  if to_regclass('public.brands') is null then
    create table public.brands (
      id   serial primary key,
      name text   unique not null
    );
    alter table public.brands enable row level security;
    create policy "Public read access" on public.brands for select using (true);
    insert into public.brands (name) values
      ('Acne Studios'), ('Arket'), ('& Other Stories'), ('A.P.C.'),
      ('Balenciaga'), ('Bottega Veneta'), ('Burberry'), ('Cos'),
      ('Fear of God'), ('Gucci'), ('Jacquemus'), ('Jil Sander'),
      ('Lemaire'), ('Louis Vuitton'), ('Maison Margiela'), ('Massimo Dutti'),
      ('Miu Miu'), ('Nike'), ('Prada'), ('Sandro'), ('The Row'),
      ('Toteme'), ('Valentino'), ('Zara');
  end if;
end
$$;

alter table public.brands add column if not exists logo_url text;

-- color_groups and products.color_group_ids: migration 021.

do $$
begin
  if to_regclass('public.outfits') is null then
    create table public.outfits (
      id                   text        primary key default gen_random_uuid()::text,
      name                 text        not null default '',
      description          text        not null default '',
      occasion             text        not null default 'casual',
      image_url            text        not null default '',
      -- [{ "product_id": "...", "role": "hero|secondary|accent" }]
      items                jsonb       not null default '[]',
      total_price_min      numeric     not null default 0,
      total_price_max      numeric     not null default 0,
      currency             text        not null default 'USD',
      style_keywords       text[]      not null default '{}',
      is_ai_generated      boolean     not null default false,
      is_saved             boolean     not null default false,
      season               text        not null default 'all',
      is_homepage_featured boolean     not null default false,
      created_at           timestamptz not null default now()
    );
    alter table public.outfits enable row level security;
    create policy "Public read access" on public.outfits for select using (true);
    create index outfits_occasion_idx   on public.outfits (occasion);
    create index outfits_created_at_idx on public.outfits (created_at desc);
  end if;
end
$$;

-- Where a published outfit came from: 'community' | 'ai' (written at approval,
-- src/app/api/looks/approve). No file added it before; the code writes it only
-- when the column is there.
alter table public.outfits add column if not exists source text;

-- ── Admin ────────────────────────────────────────────────────────────────────

do $$
begin
  if to_regclass('public.admin_audit_log') is null then
    create table public.admin_audit_log (
      id          bigserial   primary key,
      admin_id    text        not null,
      admin_email text,
      action      text        not null,
      target_id   text,
      target_type text,
      metadata    jsonb       not null default '{}',
      created_at  timestamptz not null default now()
    );
    -- No public policy: read and written through the service role only.
    alter table public.admin_audit_log enable row level security;
    create index admin_audit_log_admin_id_idx   on public.admin_audit_log (admin_id);
    create index admin_audit_log_created_at_idx on public.admin_audit_log (created_at desc);
  end if;

  -- The coming-soon signup list. The form was removed in September 2026; the
  -- Waitlist screen still lists and deletes the addresses collected before.
  if to_regclass('public.waitlist') is null then
    create table public.waitlist (
      id         uuid        primary key default gen_random_uuid(),
      email      text        not null unique,
      created_at timestamptz not null default now()
    );
    alter table public.waitlist enable row level security;
  end if;
end
$$;

-- ── Billing (supabase-migration-subscriptions.sql, -billing-events.sql) ─────

do $$
begin
  if to_regclass('public.subscriptions') is null then
    create table public.subscriptions (
      user_id            text primary key,           -- Clerk user id
      plan               text not null,              -- basic | pro | premium
      status             text not null,              -- pending | active | past_due | canceled
      ccy                integer not null default 980,
      amount             integer not null,           -- minor units (kopiykas)
      card_token         text,                       -- monobank tokenized card
      masked_pan         text,
      wallet_id          text,
      last_invoice_id    text,
      current_period_end timestamptz,
      auto_renew         boolean not null default true,
      failed_charges     integer not null default 0,
      created_at         timestamptz not null default now(),
      updated_at         timestamptz not null default now()
    );
    -- Holds card tokens: service role only.
    alter table public.subscriptions enable row level security;
    create index subscriptions_renewal_idx
      on public.subscriptions (current_period_end)
      where status = 'active' and auto_renew = true;
    create index subscriptions_last_invoice_idx
      on public.subscriptions (last_invoice_id);
  end if;

  if to_regclass('public.billing_events') is null then
    create table public.billing_events (
      id          bigint generated always as identity primary key,
      user_id     text not null,
      event_type  text not null,   -- checkout_started | payment_success | payment_failed | canceled
      kind        text,            -- initial | renewal | null
      plan        text,
      invoice_id  text,
      amount      integer,         -- minor units (kopiykas)
      ccy         integer,
      status      text,
      detail      text,
      created_at  timestamptz not null default now()
    );
    alter table public.billing_events enable row level security;
    create index billing_events_created_idx on public.billing_events (created_at desc);
    create index billing_events_user_idx    on public.billing_events (user_id);
    create index billing_events_type_idx    on public.billing_events (event_type);
  end if;
end
$$;

-- ── Shoppers' data ───────────────────────────────────────────────────────────

do $$
begin
  if to_regclass('public.user_likes') is null then
    create table public.user_likes (
      id          uuid primary key default gen_random_uuid(),
      user_id     text not null,
      entity_type text not null check (entity_type in ('outfit', 'product')),
      entity_id   text not null,
      created_at  timestamptz default now(),
      unique (user_id, entity_type, entity_id)
    );
    alter table public.user_likes enable row level security;
    create index user_likes_user_idx on public.user_likes (user_id);
  end if;

  if to_regclass('public.user_looks') is null then
    create table public.user_looks (
      id              text primary key,
      user_id         text not null,
      saved_at        timestamptz default now(),
      pieces          jsonb not null default '[]',
      total_price     numeric,
      style_keywords  text[],
      generated_image text,
      generated_style jsonb
    );
    alter table public.user_looks enable row level security;
    create index user_looks_user_idx     on public.user_looks (user_id);
    create index user_looks_saved_at_idx on public.user_looks (user_id, saved_at desc);
  end if;

  -- Looks sent for publication (src/app/api/looks/*). 008, 017, 030, 031 and
  -- 032 add look_id, name, description, occasion, season(s), ai_meta, gender.
  if to_regclass('public.pending_looks') is null then
    create table public.pending_looks (
      id              uuid        primary key default gen_random_uuid(),
      user_id         text        not null,
      generated_image text,
      generated_style text,       -- 'tryon' | 'flatlay'
      pieces          jsonb       not null default '[]',
      total_price     numeric,
      style_keywords  text[]      not null default '{}',
      status          text        not null default 'pending', -- pending | approved | rejected
      outfit_id       text,
      created_at      timestamptz not null default now()
    );
    alter table public.pending_looks enable row level security;
    create index pending_looks_status_idx on public.pending_looks (status, created_at desc);
  end if;

  -- The stylist chat, one row per user, surface and context
  -- (src/app/api/stylist/chat/history, /sessions).
  if to_regclass('public.stylist_chats') is null then
    create table public.stylist_chats (
      user_id    text        not null,
      surface    text        not null default '',
      context_id text        not null default '',
      messages   jsonb       not null default '[]',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      primary key (user_id, surface, context_id)
    );
    alter table public.stylist_chats enable row level security;
    create index stylist_chats_user_updated_idx on public.stylist_chats (user_id, updated_at desc);
  end if;
end
$$;

notify pgrst, 'reload schema';
