// Checks the catalogue sorts (G2-124) against a running site:
//
//   npm run sort:check                                # prod, https://goo-fashion.com
//   node scripts/sort-check.mjs http://localhost:3000
//
// Asks /api/products/list for the first 60 cards of each sort, as /browse and
// the builder do, and checks their order by what each card prints:
// - price sorts: by the card's price in dollars (lib/price `piecePrice`, with
//   the rates /api/exchange-rates serves — the table the cards print with;
//   a colour card at its own row's price),
//   cards with no price ("Price on the store's site") only after every priced one;
// - "New in" (`newest`, the builder's `new-in`): by date added, newest first;
// - "Under $X" (`max`, alone and with a colour picked): every card has a
//   price, at most X.
// Exits 1 on any card out of order.
import path from "node:path";

const BASE = (process.argv[2] ?? "https://goo-fashion.com").replace(/\/$/, "");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { piecePrice, hasPrice } = await import(path.join(ROOT, "src/lib/price.ts"));

const rates = await (await fetch(`${BASE}/api/exchange-rates`)).json();
const toUsd = (amount, currency) => {
  const c = (currency || "USD").trim().toUpperCase();
  if (c === "USD") return amount;
  return rates[c] > 0 ? amount / rates[c] : null;
};

/** What the card prints, in dollars, or null for none (as the server sorts). */
function cardUsd({ product, variantId }) {
  const variant = variantId ? (product.variants ?? []).find((v) => v.id === variantId) : null;
  const offer = piecePrice(product, variant, toUsd);
  if (!hasPrice(offer)) return null;
  return toUsd(offer.amount, offer.currency) ?? offer.amount;
}
const added = ({ product }) => (product.createdAt ? Date.parse(product.createdAt) : null);

const FILTERS = [
  "",
  "cat=tops&gender=women",
  "cat=footwear",
  "q=hoodie",
  "brand=Nike",
];
const SORTS = [
  { sort: "price-asc", key: cardUsd, dir: 1 },
  { sort: "price-desc", key: cardUsd, dir: -1 },
  { sort: "newest", key: added, dir: -1 },
];

let failed = 0;
const usd = (n) => (n === null ? "no price" : `$${n.toFixed(2)}`);

async function cards(params) {
  // An odd limit keeps a CDN copy from before a deploy out of the answer.
  const res = await fetch(`${BASE}/api/products/list?${params}&limit=60&offset=0&_=${Date.now()}`);
  if (!res.ok) throw new Error(`${params}: HTTP ${res.status}`);
  return (await res.json()).items;
}

/** Index of the first card out of order, or -1. */
function firstBreak(items, key, dir) {
  let seenNone = false;
  let prev = null;
  for (let i = 0; i < items.length; i++) {
    const k = key(items[i]);
    if (k === null) { seenNone = true; continue; }
    if (seenNone) return i;
    if (prev !== null && (k - prev) * dir < -1e-9) return i;
    prev = k;
  }
  return -1;
}

for (const surface of ["browse", "builder"]) {
  for (const filter of FILTERS) {
    if (surface === "builder" && filter.startsWith("q=")) continue;
    for (const { sort, key, dir } of SORTS) {
      const s = surface === "builder" && sort === "newest" ? "new-in" : sort;
      const params = `surface=${surface}${filter ? `&${filter}` : ""}&sort=${s}`;
      const items = await cards(params);
      const at = firstBreak(items, key, dir);
      const show = (i) => `${items[i].product.name} ${key === added ? items[i].product.createdAt : usd(key(items[i]))}`;
      if (at < 0) console.log(`ok   ${params} (${items.length} cards, ${show(0)} … ${show(items.length - 1)})`);
      else {
        failed++;
        console.log(`FAIL ${params}: card ${at + 1} out of order — ${show(at - 1)} then ${show(at)}`);
      }
    }
  }
}

// With a colour picked a card can be a colour row that prints its own price:
// the ceiling holds for that price too (review of #1164).
const CEILINGS = [
  ...[50, 200].map((max) => ({ max, filter: "" })),
  ...[8, 1, 12, 7].flatMap((color) => [50, 200].map((max) => ({ max, filter: `&color=${color}` }))),
];
for (const { max, filter } of CEILINGS) {
  const params = `surface=browse${filter}&max=${max}&sort=price-desc`;
  const items = await cards(params);
  const bad = items.filter((it) => { const p = cardUsd(it); return p === null || p > max + 0.5; });
  if (bad.length) {
    failed++;
    console.log(`FAIL ${params}: ${bad.length} cards over $${max} or with no price — ${bad.slice(0, 3).map((it) => `${it.product.name} ${usd(cardUsd(it))}`).join("; ")}`);
  } else console.log(`ok   ${params} (${items.length} cards, top ${usd(cardUsd(items[0]))})`);
}

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
