-- Migration 047: one brand, one name — merge the duplicate brand names (G2-77).
--
-- What it does, for each pair below (old name → the brand's name):
--   * products and removed_products with the old name in `brand` take the
--     brand's name, so the brand filter, /brands and the brand's page list one
--     brand where there were two or three;
--   * the brand's row in `brands` is added if missing, and takes the old row's
--     logo if it had none;
--   * the old name's row in `brands` is deleted.
-- Names are matched exactly, case included ("Sacai" → "sacai").
--
-- Why: stores and old imports filed one brand under several names — another
-- spelling ("C. P. Company", "Zadig & Voltaire"), a store's department
-- ("Hoodrich Womens", "Marni Kids"), the name said twice ("TOM FORD TOM FORD").
-- Each showed up as a brand of its own in the filter and on /brands, and some
-- had a page of their own. The old pages answer 301 to the brand's
-- (next.config.ts, src/lib/brand-merges.ts — the same list); the import files
-- such names under the brand from now on (decideBrand).
--
-- Without it: the duplicates stay in the brand filter and on /brands; their old
-- pages redirect anyway, so the few products under them are only reachable
-- through search and the filter.
--
-- Changes data on the live database (update, delete): Давид approved the list
-- before this was merged (roadmap, G2-77).
--
-- Idempotent: a second run finds no old names left and changes nothing.

create temporary table goo_brand_merge (old_name text primary key, new_name text not null)
  on commit drop;

insert into goo_brand_merge (old_name, new_name) values
  ('''47', '47'),
  ('AMBUSH', 'Ambush'),
  ('Anine Bing', 'ANINE BING'),
  ('Arcina Ori', 'ARCINA ORI'),
  ('Auto', 'AUTO'),
  ('Charles Jeffrey Loverboy', 'Charles Jeffrey LOVERBOY'),
  ('Coor', 'COOR'),
  ('C. P. Company', 'C.P. Company'),
  ('Ducie', 'ducie'),
  ('House of Errors', 'HOUSE OF ERRORS'),
  ('_J.L.-A.L_', '_J.L-A.L_'),
  ('J. W. Anderson', 'JW Anderson'),
  ('J.W. Anderson', 'JW Anderson'),
  ('Less', 'LESS'),
  ('Maison Mihara Yasuhiro', 'Maison MIHARA YASUHIRO'),
  ('Moos Studio', 'MOOS STUDIO'),
  ('Rag & Bone', 'rag & bone'),
  ('Sacai', 'sacai'),
  ('SIR', 'SIR.'),
  ('Skims', 'SKIMS'),
  ('S Max Mara', '''S Max Mara'),
  ('Super Yaya', 'SUPER YAYA'),
  ('Undercover', 'UNDERCOVER'),
  ('Vaquera', 'VAQUERA'),
  ('Yume Yume', 'YUME YUME'),
  ('Zadig & Voltaire', 'Zadig&Voltaire'),
  ('Hoodrich Womens', 'Hoodrich'),
  ('Hoodrich Accessories', 'Hoodrich'),
  ('TOM FORD TOM FORD', 'TOM FORD'),
  ('KEEN FOOTWEAR', 'KEEN'),
  ('CASABLANCA KIDS', 'Casablanca'),
  ('Casablanca Kids', 'Casablanca'),
  ('Karl Lagerfeld Kids', 'Karl Lagerfeld'),
  ('Kenzo Kids', 'Kenzo'),
  ('Marc Jacobs Kids', 'Marc Jacobs'),
  ('Marni Kids', 'Marni'),
  ('Moon Boot Kids', 'Moon Boot'),
  ('New Balance Kids', 'New Balance'),
  ('Zadig & Voltaire Kids', 'Zadig&Voltaire'),
  ('Balenciaga Eyewear', 'Balenciaga'),
  ('Gucci Eyewear', 'Gucci'),
  ('Miu Miu Eyewear', 'Miu Miu'),
  ('Hellstar Studios', 'Hellstar'),
  ('Mowalola ltd', 'MOWALOLA'),
  ('Search Timberland', 'Timberland'),
  ('Ami', 'AMI Paris'),
  ('Ami Alexandre Mattiussi', 'AMI Paris'),
  ('Christian Dior', 'Dior'),
  ('McQueen', 'Alexander McQueen'),
  ('Paco Rabanne', 'Rabanne'),
  ('Kurt Geiger', 'Kurt Geiger London')
on conflict (old_name) do nothing;

-- The brand's row, where only the old name was listed.
insert into public.brands (name)
select distinct m.new_name
from goo_brand_merge m
join public.brands o on o.name = m.old_name
on conflict (name) do nothing;

-- The old row's logo, where the brand's row has none.
update public.brands b
set logo_url = o.logo_url
from goo_brand_merge m
join public.brands o on o.name = m.old_name
where b.name = m.new_name
  and coalesce(b.logo_url, '') = ''
  and coalesce(o.logo_url, '') <> '';

update public.products p
set brand = m.new_name
from goo_brand_merge m
where p.brand = m.old_name;

update public.removed_products r
set brand = m.new_name
from goo_brand_merge m
where r.brand = m.old_name;

delete from public.brands b
using goo_brand_merge m
where b.name = m.old_name;
