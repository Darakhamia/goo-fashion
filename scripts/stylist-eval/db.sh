#!/usr/bin/env bash
# Local database for the stylist check (G2-39): Postgres with the products the
# check needs, their colour groups and the real stylist_candidates function
# (migrations 033 and 049 as they are).
#
#   bash scripts/stylist-eval/db.sh      # after fetch.mjs
#
# Needs Postgres 15/16 server binaries and node. Everything lives in
# $STYLIST_EVAL_DIR (default /tmp/goo-stylist-eval); the repository is not touched.
set -euo pipefail

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
WORK="${STYLIST_EVAL_DIR:-/tmp/goo-stylist-eval}"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
PGPORT="${STYLIST_EVAL_PGPORT:-5546}"
[ -f "$WORK/catalogue.json" ] || { echo "no $WORK/catalogue.json — run fetch.mjs first"; exit 1; }

chmod 777 "$WORK"
as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
if [ -d "$WORK/pg" ]; then as_pg "$PGBIN/pg_ctl" -D "$WORK/pg" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK/pg"; fi
as_pg "$PGBIN/initdb" -D "$WORK/pg" -U postgres -A trust >/dev/null
as_pg "$PGBIN/pg_ctl" -D "$WORK/pg" -l "$WORK/pg.log" -w \
  -o "-p $PGPORT -c listen_addresses=localhost -c unix_socket_directories=$WORK" start >/dev/null

# The catalogue as tab-separated rows; arrays as Postgres literals.
node -e '
const fs = require("fs");
const { products } = JSON.parse(fs.readFileSync(process.argv[1] + "/catalogue.json", "utf8"));
const cell = (v) => String(v ?? "").replace(/[\\\t\n\r]/g, " ");
const arr = (a) => "{" + (a ?? []).map((s) => "\"" + cell(s).replace(/"/g, "") + "\"").join(",") + "}";
const rows = products.map((p) => [p.id, cell(p.name), cell(p.brand), cell(p.category), p.subcategory ? cell(p.subcategory) : "\\N",
  cell(p.description), arr(p.colors), cell(p.material), arr(p.styleKeywords), p.gender ? cell(p.gender) : "\\N",
  p.priceMin ?? 0, p.priceMin ?? 0, "{" + (p.colorGroupIds ?? []).join(",") + "}"].join("\t"));
fs.writeFileSync(process.argv[1] + "/products.tsv", rows.join("\n") + "\n");
' "$WORK"

export PGHOST=localhost PGPORT PGUSER=postgres PGDATABASE=postgres
psql -v ON_ERROR_STOP=1 -q <<SQL
create table products (
  id text primary key, name text not null, brand text not null default '', category text not null default '',
  subcategory text, description text not null default '', colors text[] not null default '{}',
  material text not null default '', style_keywords text[] not null default '{}', gender text,
  price_min numeric not null default 0, price_min_usd numeric, color_group_ids int[] not null default '{}',
  fts tsvector
);
\copy products (id, name, brand, category, subcategory, description, colors, material, style_keywords, gender, price_min, price_min_usd, color_group_ids) from '$WORK/products.tsv'
-- The colour groups with the site's ids (lib/catalogue/standard-colors), which
-- the catalogue's color_group_ids point at.
create table color_groups (id int primary key, name text not null);
insert into color_groups values (1,'White'),(2,'Multicolor'),(3,'Brown'),(4,'Pink'),(5,'Yellow'),(6,'Orange'),
  (7,'Grey'),(8,'Black'),(9,'Green'),(10,'Red'),(11,'Violet'),(12,'Blue'),(13,'Beige');
-- The search text exactly as migration 006 builds it.
update products set fts = to_tsvector('english',
  coalesce(name, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(description, '') || ' ' ||
  coalesce(category, '') || ' ' || coalesce(array_to_string(style_keywords, ' '), ''));
create index on products using gin (fts);
SQL
# notify pgrst is harmless without PostgREST.
psql -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/033_stylist_candidates.sql"
psql -v ON_ERROR_STOP=1 -q -f "$ROOT/supabase/migrations/049_stylist_candidates_colour.sql"
echo "ready: $(psql -At -c 'select count(*) from products') products on port $PGPORT"
