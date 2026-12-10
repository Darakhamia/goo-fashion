-- Migration 049: the AI stylist's candidate list knows colour (G2-39, step 2).
--
-- stylist_candidates (033) ranks a request by its words, categories, gender
-- and budget. It does not know colour: a product's colour lives in
-- products.color_group_ids (021), not in the search text, and most names do
-- not say it ("Double-Knit Flight Jacket", colour "Company Olive"). So for
-- "green bomber jacket" the list held whatever bombers and jackets the words
-- found first, and only 1 of the 9 green bombers in the catalogue reached it.
--
-- Two new arguments, both default null:
--
--   * prefer_color_groups — colour group names the shopper asked for
--     ('Green'). Within each brand and each category, pieces in one of those
--     groups come right after the word match, before the preferred
--     subcategory and the word rank.
--   * avoid_color_groups — colour groups the shopper said no to ("not black").
--     A piece whose main colour group (the first in color_group_ids) is one of
--     them goes to the end of its category.
--
-- Nothing is filtered out by colour: a category with no piece of that colour
-- still has pieces to choose from. Names are matched to color_groups by name,
-- case-insensitively, so the ids of any database are right.
--
-- Without colour arguments the list is the same as 033's, row for row. The
-- old eight-argument function is dropped first: create or replace with two
-- more arguments would add a second function, and PostgREST would fail with
-- "function … is not unique". The site keeps working without this migration:
-- it asks again without the colour arguments (src/app/api/stylist/chat/route.ts).
--
-- Changes no existing data. Idempotent: safe to re-run.

drop function if exists stylist_candidates(text, int, text[], text[], numeric, text, int, int);

create or replace function stylist_candidates(
  query_text           text    default null,
  match_count          int     default 48,
  filter_categories    text[]  default null,
  prefer_subcategories text[]  default null,
  max_price_usd        numeric default null,
  filter_gender        text    default null,
  per_category         int     default 8,
  per_brand            int     default 3,
  prefer_color_groups  text[]  default null,
  avoid_color_groups   text[]  default null
)
returns table (
  id             text,
  name           text,
  brand          text,
  category       text,
  subcategory    text,
  gender         text,
  price_min      numeric,
  price_usd      numeric,
  style_keywords text[],
  description    text,
  rank           float
)
language plpgsql
stable
as $$
#variable_conflict use_column
declare
  tsq       tsquery;
  terms     text;
  want_ids  int[];
  avoid_ids int[];
begin
  -- Colour group names to ids, as this database numbers them.
  if prefer_color_groups is not null and cardinality(prefer_color_groups) > 0 then
    select array_agg(g.id) into want_ids
      from color_groups g
     where lower(btrim(g.name)) = any (select lower(btrim(n)) from unnest(prefer_color_groups) n);
  end if;
  if avoid_color_groups is not null and cardinality(avoid_color_groups) > 0 then
    select array_agg(g.id) into avoid_ids
      from color_groups g
     where lower(btrim(g.name)) = any (select lower(btrim(n)) from unnest(avoid_color_groups) n);
  end if;

  -- The request's own lexemes, OR-ed. to_tsvector drops stopwords and stems
  -- ("hoodies" → "hoodi"); the lexemes are already stemmed, so they are joined
  -- under the 'simple' config rather than stemmed a second time.
  if query_text is not null and btrim(query_text) <> '' then
    select string_agg(quote_literal(lex), ' | ')
      into terms
      from unnest(tsvector_to_array(to_tsvector('english', query_text))) as lex;
    if terms is not null then
      begin
        tsq := to_tsquery('simple', terms);
      exception when others then
        tsq := null;
      end;
    end if;
  end if;

  -- Within each category, pieces that match the words come first, best match
  -- first, the asked colour first among them (049); the rest of the category's places go to pieces that fit the
  -- filters without matching. So a look for a date in which the words found
  -- only jeans and hoodies still gets shoes and a jacket to choose from.
  return query
    with pool as (
      select
        p.id, p.name, p.brand, p.category, p.subcategory, p.gender,
        p.price_min,
        coalesce(p.price_min_usd, p.price_min) as price_usd,
        p.style_keywords, p.description,
        (tsq is not null and coalesce(p.fts @@ tsq, false)) as matched,
        (case when tsq is null then 0.0 else ts_rank(p.fts, tsq) end)::float as rank,
        coalesce(p.subcategory = any(prefer_subcategories), false) as preferred,
        (want_ids is not null and coalesce(p.color_group_ids && want_ids, false)) as coloured,
        (avoid_ids is not null and coalesce(p.color_group_ids[1] = any(avoid_ids), false)) as avoided
      from products p
      where coalesce(p.price_min_usd, p.price_min, 0) > 0
        and (filter_categories is null or p.category = any(filter_categories))
        and (max_price_usd is null or coalesce(p.price_min_usd, p.price_min) <= max_price_usd)
        and (
          filter_gender is null
          or p.gender is null
          or p.gender = ''
          or p.gender = filter_gender
          or p.gender = 'unisex'
        )
    ),
    by_brand as (
      select
        pool.*,
        row_number() over (
          partition by pool.category, lower(coalesce(pool.brand, ''))
          order by pool.avoided, pool.matched desc, pool.coloured desc, pool.preferred desc, pool.rank desc, md5(pool.id)
        ) as brand_n
      from pool
    ),
    by_category as (
      select
        b.*,
        row_number() over (
          partition by b.category
          order by b.avoided, b.matched desc, b.coloured desc, b.preferred desc, b.rank desc, md5(b.id)
        ) as cat_n
      from by_brand b
      where b.brand_n <= per_brand
    )
    select
      c.id, c.name, c.brand, c.category, c.subcategory, c.gender,
      c.price_min, c.price_usd, c.style_keywords, c.description, c.rank
    from by_category c
    where c.cat_n <= per_category
    -- Categories take turns: every category's best piece before any
    -- category's second, so a long list of one kind cannot crowd out the rest.
    order by c.cat_n, c.avoided, c.matched desc, c.coloured desc, c.preferred desc, c.rank desc, md5(c.id)
    limit match_count;
end;
$$;

notify pgrst, 'reload schema';
