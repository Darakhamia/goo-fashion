// Downloads the public catalogue for the stylist check (G2-39):
//
//   node scripts/stylist-eval/fetch.mjs            # from https://goo-fashion.com
//   STYLIST_EVAL_SITE=http://localhost:3000 node scripts/stylist-eval/fetch.mjs
//
// The same cards the storefront shows (GET /api/products/list, 200 a page),
// written to $STYLIST_EVAL_DIR/catalogue.json (default /tmp/goo-stylist-eval).
// No key: the list is public. Takes about two minutes for 14 000 products.
import fs from "node:fs";
import path from "node:path";

const SITE = process.env.STYLIST_EVAL_SITE ?? "https://goo-fashion.com";
const DIR = process.env.STYLIST_EVAL_DIR ?? "/tmp/goo-stylist-eval";
const PAGE = 200;

async function page(offset) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${SITE}/api/products/list?limit=${PAGE}&offset=${offset}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

fs.mkdirSync(DIR, { recursive: true });
const byId = new Map();
const first = await page(0);
for (const it of first.items) byId.set(it.product.id, it.product);
for (let offset = PAGE; offset < first.total; offset += PAGE) {
  const { items } = await page(offset);
  for (const it of items) byId.set(it.product.id, it.product);
  process.stdout.write(`\r${byId.size} / ${first.total}`);
}
const out = path.join(DIR, "catalogue.json");
fs.writeFileSync(out, JSON.stringify({ site: SITE, fetchedAt: new Date().toISOString(), products: [...byId.values()] }));
console.log(`\n${byId.size} products → ${out}`);
