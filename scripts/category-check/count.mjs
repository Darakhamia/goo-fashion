// Counts catalogue pieces filed in a category their own name contradicts, by
// the importer's current rules (G2-113). Reads only: the public catalogue API
// of the site, page by page, and nothing in the database is changed.
//
//   node --import ./scripts/category-check/load.mjs scripts/category-check/count.mjs \
//     [--site=https://goo-fashion.com] [--from=catalogue.json] [--md=out.md]
//
// A piece counts when its name names a garment strongly (not "knit", "vest")
// and that garment belongs to another group of the shop's menu, or when its
// name names no garment and names goods the catalogue has no place for
// (notCatalogueKind). Group, not bucket: a shirt filed under Tops, or a bag
// under Accessories, is where a visitor looks for it.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const { matchGarment } = await import(path.join(ROOT, "src/lib/taxonomy/garments.ts"));
const { matchCategory } = await import(path.join(ROOT, "src/lib/server/product-fields.ts"));
const { notCatalogueKind } = await import(path.join(ROOT, "src/lib/taxonomy/not-catalogue.ts"));

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, ...v] = a.replace(/^--/, "").split("=");
  return [k, v.join("=") || true];
}));

async function load() {
  if (args.from) return JSON.parse(fs.readFileSync(args.from, "utf8"));
  const site = (args.site || "https://goo-fashion.com").replace(/\/$/, "");
  const all = [];
  for (let offset = 0, total = 1; offset < total; offset += 100) {
    const res = await fetch(`${site}/api/products?limit=100&offset=${offset}`);
    if (!res.ok) throw new Error(`${res.status} at offset ${offset}`);
    total = Number(res.headers.get("x-total-count"));
    const page = await res.json();
    if (!page.length) break;
    all.push(...page);
  }
  return all;
}

const GROUP = {
  outerwear: "Outerwear", blazers: "Outerwear",
  tops: "Tops", shirts: "Tops", knitwear: "Tops",
  bottoms: "Bottoms", jeans: "Bottoms", shorts: "Bottoms", skirts: "Bottoms",
  dresses: "Dresses", jumpsuits: "Dresses",
  footwear: "Footwear",
  bags: "Accessories", accessories: "Accessories",
  swimwear: "Swimwear",
};

const products = await load();
const wrong = [];
const notCatalogue = [];
for (const p of products) {
  const m = matchGarment(p.name);
  if (m && !m.weak) {
    if (GROUP[m.category] && GROUP[p.category] && GROUP[m.category] !== GROUP[p.category]) {
      wrong.push({ ...p, should: m.category, why: m.matched });
    }
    continue;
  }
  if (!matchCategory(p.name)) {
    const kind = notCatalogueKind(p.name);
    if (kind) notCatalogue.push({ ...p, kind });
  }
}

const row = (p, extra) => `| \`${p.id.slice(0, 8)}\` | ${p.brand} | ${p.name.replace(/\|/g, "/")} | ${p.category} | ${extra} |`;
const lines = [];
lines.push(`Catalogue: ${products.length} pieces (public API, grouped).`);
lines.push(`Filed in the wrong group by their own name: ${wrong.length}.`);
lines.push(`Goods the catalogue has no place for: ${notCatalogue.length}.`);
const byPair = {};
for (const p of wrong) {
  const k = `${GROUP[p.category]} → ${GROUP[p.should]}`;
  byPair[k] = (byPair[k] || 0) + 1;
}
const byKind = {};
for (const p of notCatalogue) byKind[p.kind] = (byKind[p.kind] || 0) + 1;
console.log(lines.join("\n"));
console.log(byPair);
console.log(byKind);

if (args.md) {
  const md = [
    "## Не в своей группе",
    "",
    "| id | Бренд | Название | Сейчас | Должна быть (слово) |",
    "|---|---|---|---|---|",
    ...wrong
      .sort((a, b) => a.category.localeCompare(b.category) || a.brand.localeCompare(b.brand))
      .map((p) => row(p, `${p.should} («${p.why}»)`)),
    "",
    "## Не одежда",
    "",
    "| id | Бренд | Название | Сейчас | Вид |",
    "|---|---|---|---|---|",
    ...notCatalogue
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.brand.localeCompare(b.brand))
      .map((p) => row(p, p.kind)),
    "",
  ].join("\n");
  fs.writeFileSync(args.md, md);
}
