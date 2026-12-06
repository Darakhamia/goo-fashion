-- Rare cases for the G2-57 comparison (small-answers-compare.mjs): products the
-- uniform seed has none of. Run on the stand's database after seed.sql:
--   psql -h localhost -p 5544 -U postgres -q -f scripts/db-speed/small-answers-edge.sql
-- Idempotent: removes its own rows (brand starting with "Edge" or "adidas") first.

delete from products where brand ilike 'edge%' or brand ilike 'adidas%';

insert into products (id, name, brand, category, subcategory, image_url, images, retailers,
                      price_min, price_max, currency, gender, created_at, updated_at,
                      variant_group_id, is_group_primary)
values
  -- Shop links: several per product, odd hosts, names with spaces, official flags.
  (gen_random_uuid(), 'Edge Coat A', 'Edge Brand', 'outerwear', 'Coats', 'https://img.example/a.jpg',
   array['https://img.example/a1.jpg', 'ftp://img.example/a2.jpg', 'https://img.example/a3.jpg'],
   '[{"name":"  Farfetch ","url":"https://WWW.Farfetch.com/item/1","isOfficial":false},
     {"name":"Farfetch","url":"https://farfetch.com/item/2"},
     {"name":"SSENSE","url":"https://user:pw@www.ssense.com:8443/x?y#z","isOfficial":true}]',
   120, 180, 'EUR', 'women', now() - interval '1 day', now() - interval '1 hour', null, null),
  -- The store named like the brand, not official: shown by its host's name.
  (gen_random_uuid(), 'Edge Coat B', 'Edge Brand', 'outerwear', 'Coats', '', '{}',
   '[{"name":"Edge Brand","url":"https://www.mytheresa.com/p/1"}]',
   0, 0, 'USD', 'unisex', now() - interval '2 days', now() - interval '2 days', null, null),
  -- The same, official: keeps the brand's name.
  (gen_random_uuid(), 'Edge Coat C', 'edge brand', 'outerwear', null, '', array['not-a-link'],
   '[{"name":"Edge Brand","url":"https://edgebrand.com/c","isOfficial":true}]',
   99, 0, 'GBP', null, now() - interval '3 days', now() - interval '3 days', null, null),
  -- Links without a scheme, an empty one, a non-object entry, an empty name.
  (gen_random_uuid(), 'Edge Boot D', 'Edge Brand', 'footwear', '', 'https://img.example/d.jpg', '{}',
   '[{"name":"Weird","url":"weird.example.com/x"},{"name":"","url":""},"just text",{"name":"","url":"http://Shop.Example.org./d"}]',
   99, 250, 'USD', 'men', now() - interval '4 days', now() - interval '4 days', null, null),
  -- Not an array at all.
  (gen_random_uuid(), 'Edge Boot E', 'Edge Brand', 'footwear', 'Boots', 'https://img.example/e.jpg', '{}',
   '{"name":"Object","url":"https://object.example.com"}',
   250, 250, 'USD', 'men', now() - interval '5 days', now() - interval '5 days', null, null),
  -- A brand with a line: "adidas" and "Adidas" are one brand, "adidas Originals" its line.
  (gen_random_uuid(), 'Edge Sneaker F', 'adidas', 'footwear', 'Sneakers', 'https://img.example/f.jpg', '{}',
   '[{"name":"adidas","url":"https://www.adidas.com/f","isOfficial":true}]',
   100, 120, 'USD', 'unisex', now() - interval '6 days', now() - interval '6 days', null, null),
  (gen_random_uuid(), 'Edge Sneaker G', 'Adidas', 'footwear', 'Sneakers', 'https://img.example/g.jpg', '{}',
   '[{"name":"END.","url":"https://www.endclothing.com/g"}]',
   90, 90, 'USD', 'men', now() - interval '7 days', now() - interval '7 days', null, null),
  (gen_random_uuid(), 'Edge Sneaker H', 'adidas Originals', 'footwear', 'Sneakers', 'https://img.example/h.jpg', '{}',
   '[{"name":"END.","url":"https://www.endclothing.com/h"}]',
   90, 95, 'USD', 'women', now() - interval '8 days', now() - interval '8 days', null, null),
  (gen_random_uuid(), 'Edge Hoodie I', 'adidas Originals', 'tops', 'Hoodies & Sweatshirts', 'https://img.example/i.jpg', '{}',
   '[]', 60, 60, 'USD', 'women', now() - interval '9 days', now() - interval '9 days', null, null),
  -- A colour group whose marked primary is the older one; the newer is not listed.
  (gen_random_uuid(), 'Edge Bag J red', 'Edge Brand', 'bags', 'Bags', 'https://img.example/j1.jpg', '{}',
   '[{"name":"Net","url":"https://www.net-a-porter.com/j1"}]',
   300, 300, 'USD', 'women', now() - interval '10 days', now() - interval '10 days', 'edge-group-j', true),
  (gen_random_uuid(), 'Edge Bag J blue', 'Edge Brand', 'bags', 'Bags', 'https://img.example/j2.jpg', '{}',
   '[{"name":"Net","url":"https://www.net-a-porter.com/j2"}]',
   10, 10, 'USD', 'women', now() - interval '1 minute', now() - interval '1 minute', 'edge-group-j', false),
  -- A colour group with no primary marked: the newest member is listed.
  (gen_random_uuid(), 'Edge Belt K old', 'Edge Brand', 'accessories', 'Belts', 'https://img.example/k1.jpg', '{}',
   '[]', 40, 40, 'USD', null, now() - interval '12 days', now() - interval '12 days', 'edge-group-k', false),
  (gen_random_uuid(), 'Edge Belt K new', 'Edge Brand', 'accessories', 'Belts', 'https://img.example/k2.jpg', '{}',
   '[]', 45, 45, 'USD', null, now() - interval '11 days', now() - interval '11 days', 'edge-group-k', null);
