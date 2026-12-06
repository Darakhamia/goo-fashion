-- Seed for the query-count stand (G2-03). Sizes follow what is known about prod
-- on 2026-12-06: 17 342 products with embeddings. Users, analytics and
-- subscriptions are assumptions (prod is not reachable from the stand) —
-- change the \set lines to try other sizes.
\set products 17342
\set outfits 43
\set page_views 150000
\set events 300000
\set vitals 150000
\set likes 5000
\set looks 1500
\set audit 5000

truncate products cascade;
insert into products (id, name, brand, category, subcategory, description, image_url, images, colors, sizes,
  material, retailers, price_min, price_max, currency, is_new, style_keywords, gender, created_at,
  variant_group_id, color_hex, is_group_primary, color_group_ids, status, source_url, price_min_usd,
  price_max_usd, source_price, source_currency, fx_rate, fx_date, mpn, sku, bg_color, embedding)
select
  'p-' || lpad(i::text, 6, '0'),
  (array['Oversized','Relaxed','Cropped','Heavyweight','Vintage','Classic'])[1 + i % 6] || ' ' ||
    (array['Hoodie','Zip Jacket','Cargo Pants','Sneakers','Tee','Denim','Coat','Cap'])[1 + i % 8] || ' ' || i,
  'Brand ' || (i % 180),
  (array['outerwear','tops','bottoms','dresses','footwear','accessories'])[1 + i % 6],
  (array['Hoodies','Jackets','Jeans','Sneakers','T-Shirts','Coats'])[1 + i % 6],
  repeat('Cut from heavyweight cotton with a relaxed fit and dropped shoulders. ', 7),
  'https://img.example.com/products/' || md5(i::text) || '/main-1200x1600.jpg',
  array['https://img.example.com/products/' || md5(i::text) || '/1-1200x1600.jpg',
        'https://img.example.com/products/' || md5(i::text) || '/2-1200x1600.jpg',
        'https://img.example.com/products/' || md5(i::text) || '/3-1200x1600.jpg',
        'https://img.example.com/products/' || md5(i::text) || '/4-1200x1600.jpg'],
  array[(array['Black','White','Grey','Blue','Beige'])[1 + i % 5]],
  array['XS','S','M','L','XL'],
  '100% cotton',
  jsonb_build_array(jsonb_build_object('name', 'Store ' || (i % 60), 'url',
    'https://store' || (i % 60) || '.example.com/products/item-' || i, 'price', 40 + i % 300,
    'currency', 'USD', 'availability', 'in stock', 'isOfficial', i % 4 = 0)),
  40 + i % 300, 40 + i % 300, 'USD', i % 50 = 0,
  array[(array['streetwear','minimal','classic','sport'])[1 + i % 4]],
  (array['men','women','unisex'])[1 + i % 3],
  now() - (i || ' minutes')::interval,
  case when i % 5 < 2 then 'g-' || (i / 5) end,
  '#111111', i % 5 = 0, array[1 + i % 13], 'published',
  'https://store' || (i % 60) || '.example.com/products/item-' || i,
  40 + i % 300, 40 + i % 300, 40 + i % 300, 'EUR', 1.08, current_date, 'MPN' || i, 'SKU' || i, '#f2f2f2',
  -- one shared vector per 50 rows keeps the seed fast; row size is what matters
  (select ('[' || string_agg(((i % 50) * 0.001 + g * 0.0001)::real::text, ',') || ']')::vector
     from generate_series(1, 1536) g)
from generate_series(1, :products) i;

insert into brands (name, logo_url)
select 'Brand ' || i, 'https://img.example.com/brands/' || i || '.png' from generate_series(0, 179) i
on conflict do nothing;

truncate outfits;
insert into outfits (id, name, description, occasion, image_url, items, total_price_min, total_price_max,
  currency, style_keywords, is_ai_generated, season, seasons, gender, is_homepage_featured, created_at)
select 'o-' || lpad(i::text, 4, '0'), 'Look ' || i, repeat('A relaxed city look. ', 6), 'casual',
  'https://img.example.com/outfits/' || i || '.jpg',
  (select jsonb_agg(jsonb_build_object('product_id', 'p-' || lpad(((i * 37 + k * 911) % :products + 1)::text, 6, '0'),
     'role', (array['hero','secondary','accent'])[1 + k % 3])) from generate_series(0, 4) k),
  300, 900, 'USD', array['streetwear'], i % 3 = 0, 'all', array['spring','autumn'],
  (array['men','women','unisex'])[1 + i % 3], i <= 6, now() - (i || ' hours')::interval
from generate_series(1, :outfits) i;

truncate page_views, analytics_events, web_vitals;
insert into page_views (ts, session_id, user_id, path, referrer, country, device, browser, os, load_ms, ttfb_ms)
select now() - (random() * interval '90 days'), 's' || (i % 40000), case when i % 9 = 0 then 'user_' || (i % 300) end,
  (array['/', '/browse', '/product/p-000123', '/outfits/all', '/builder', '/plans'])[1 + i % 6],
  'https://www.google.com/', (array['US','GB','DE','UA','FR'])[1 + i % 5],
  (array['mobile','desktop'])[1 + i % 2], 'Chrome', 'iOS', 900 + i % 3000, 100 + i % 900
from generate_series(1, :page_views) i;
insert into analytics_events (ts, session_id, user_id, event, target_id, props)
select now() - (random() * interval '90 days'), 's' || (i % 40000), case when i % 9 = 0 then 'user_' || (i % 300) end,
  (array['product_view','outfit_view','store_click','like','search','stylist_message','builder_add'])[1 + i % 7],
  'p-' || lpad((1 + i % :products)::text, 6, '0'), jsonb_build_object('store', 'Store ' || (i % 60))
from generate_series(1, :events) i;
insert into web_vitals (ts, session_id, path, metric, value, rating, device)
select now() - (random() * interval '90 days'), 's' || (i % 40000),
  (array['/', '/browse', '/product/p-000123', '/builder'])[1 + i % 4],
  (array['LCP','INP','CLS','TTFB','FCP'])[1 + i % 5], 500 + i % 4000, 'good', 'mobile'
from generate_series(1, :vitals) i;

truncate user_likes, user_looks, subscriptions, billing_events, admin_audit_log, stylist_daily_usage;
insert into user_likes (user_id, entity_type, entity_id)
select 'user_' || (i % 300), 'product', 'p-' || lpad(i::text, 6, '0') from generate_series(1, :likes) i;
insert into user_looks (id, user_id, pieces, total_price, style_keywords, look_name)
select 'look-' || i, 'user_' || (i % 300),
  (select jsonb_agg(jsonb_build_object('id', 'p-' || lpad(((i * 13 + k) % :products + 1)::text, 6, '0'))) from generate_series(1, 4) k),
  400, array['streetwear'], 'My look ' || i
from generate_series(1, :looks) i;
insert into subscriptions (user_id, plan, status, amount, masked_pan, current_period_end, auto_renew)
select 'user_' || i, (array['basic','pro','premium'])[1 + i % 3], (array['active','active','canceled','past_due'])[1 + i % 4],
  39900, '537541******1234', now() + interval '20 days', true
from generate_series(0, 39) i;
insert into billing_events (user_id, event_type, kind, plan, invoice_id, amount, ccy, status)
select 'user_' || (i % 40), 'charge', 'renewal', 'pro', 'inv' || i, 39900, 980, 'success' from generate_series(1, 400) i;
insert into admin_audit_log (admin_id, admin_email, action, target_id, target_type, metadata, created_at)
select 'user_0', 'admin@example.com', (array['product.update','product.create','outfit.update','user.plan'])[1 + i % 4],
  'p-' || lpad((1 + i % :products)::text, 6, '0'), 'product', '{"fields":["name"]}', now() - (i || ' minutes')::interval
from generate_series(1, :audit) i;
insert into stylist_daily_usage (user_id, usage_date, count)
select 'user_' || (i % 300), current_date - (i % 30), 1 + i % 5 from generate_series(1, 3000) i on conflict do nothing;
insert into blog_posts (slug, title, excerpt, body, category, is_published, published_at)
select 'post-' || i, 'How to style ' || i, 'Short excerpt.', repeat('Paragraph of text. ', 300), 'guides', true, now() - (i || ' days')::interval
from generate_series(1, 12) i on conflict do nothing;
analyze;
