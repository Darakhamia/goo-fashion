// Checks the shopper-facing price rules (G2-82) in plain Node:
//
//   npm run price:check
//
// src/lib/price.ts is loaded as is (Node strips the types). Exits 1 if any
// check failed, after printing every result.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const p = await import(path.join(ROOT, "src/lib/price.ts"));

let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) failed++;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ── itemPrice: the store's own price wins over the import-day dollar figure ──
// The Cold Culture tee from the 10.12 walk-through: €49 at the store, stored
// as $54.92 at import. Card and product page must both start from €49.
const tee = { priceMin: 54.92, currency: "USD", retailers: [{ price: 49, currency: "EUR" }] };
check("one store in euros → that store's euro price", same(p.itemPrice(tee), { amount: 49, currency: "EUR" }));

check("no stores → catalogue price", same(p.itemPrice({ priceMin: 120, currency: "usd", retailers: [] }), { amount: 120, currency: "USD" }));
check("stores without a price → catalogue price",
  same(p.itemPrice({ priceMin: 120, currency: "USD", retailers: [{ price: 0, currency: "EUR" }] }), { amount: 120, currency: "USD" }));
check("missing currency on product → USD", same(p.itemPrice({ priceMin: 10 }), { amount: 10, currency: "USD" }));

const sameCurrency = { priceMin: 1, currency: "USD", retailers: [{ price: 90, currency: "EUR" }, { price: 80, currency: "eur" }] };
check("one currency → cheapest without rates", same(p.itemPrice(sameCurrency), { amount: 80, currency: "EUR" }));

const rates = { EUR: 0.9, UAH: 45 };
const toUsd = (a, c) => (rates[c] ? a / rates[c] : null);
// ₴3,900 ≈ $86.7, €80 ≈ $88.9, $95.
const mixed = { priceMin: 1, currency: "USD", retailers: [{ price: 3900, currency: "UAH" }, { price: 95, currency: "USD" }, { price: 80, currency: "EUR" }] };
check("mixed currencies → cheapest in dollars, in its own currency", same(p.itemPrice(mixed, toUsd), { amount: 3900, currency: "UAH" }));
check("mixed currencies, no rates → only USD offers can win",
  same(p.itemPrice(mixed), { amount: 95, currency: "USD" }));
check("unknown currency never wins",
  same(p.itemPrice({ priceMin: 5, currency: "USD", retailers: [{ price: 1, currency: "XYZ" }, { price: 50, currency: "USD" }] }, toUsd), { amount: 50, currency: "USD" }));

const range = p.itemPriceRange({ priceMin: 1, priceMax: 2, currency: "USD", retailers: [{ price: 90, currency: "EUR" }, { price: 80, currency: "EUR" }] });
check("range → cheapest and dearest store", same(range, { min: { amount: 80, currency: "EUR" }, max: { amount: 90, currency: "EUR" } }));
const lone = p.itemPriceRange(tee);
check("one store → both ends the same offer", same(lone.min, lone.max));

// ── piecePrice / totalUsd ────────────────────────────────────────────────────
check("no variant → itemPrice", same(p.piecePrice({ id: "a", ...tee }, null), { amount: 49, currency: "EUR" }));
check("variant that is the row itself → itemPrice", same(p.piecePrice({ id: "a", ...tee }, { id: "a", priceMin: 1 }), { amount: 49, currency: "EUR" }));
check("other colour row → its catalogue price", same(p.piecePrice({ id: "a", ...tee }, { id: "b", priceMin: 60 }), { amount: 60, currency: "USD" }));
const inUsd = (a, c) => (c === "USD" ? a : toUsd(a, c));
const total = p.totalUsd([tee, { priceMin: 100, currency: "USD", retailers: [] }], inUsd);
check("total adds each piece's itemPrice in dollars", Math.abs(total - (49 / 0.9 + 100)) < 1e-9);
const both = p.totalUsdRange([{ priceMin: 1, priceMax: 2, currency: "USD", retailers: [{ price: 10, currency: "USD" }, { price: 30, currency: "USD" }] }, { priceMin: 5, currency: "USD" }], inUsd);
check("total range: cheapest and dearest store of each piece", both.min === 15 && both.max === 35);
check("unconvertible piece adds nothing", p.totalUsd([{ priceMin: 5, currency: "XYZ" }], inUsd) === 0);

// ── Prices that are not real (G2-98) ────────────────────────────────────────
// Goat's "€1.407" is €1,407 read as 1.407; a store without a price sends 0.
check("0 is not a price", !p.isRealPrice(0, "USD"));
check("€1.407 is not a price", !p.isRealPrice(1.407, "EUR"));
check("$4.99 is not a price", !p.isRealPrice(4.99, "USD"));
check("$12 keychain is a price", p.isRealPrice(12, "USD"));
check("₴300 is judged in dollars with a rate", !p.isRealPrice(150, "UAH", toUsd) && p.isRealPrice(300, "UAH", toUsd));
check("₴150 without a rate is let through", p.isRealPrice(150, "UAH"));
const arc = { priceMin: 457.05, currency: "USD", retailers: [{ price: 0, currency: "USD" }] };
check("store at 0 → catalogue price", same(p.itemPrice(arc), { amount: 457.05, currency: "USD" }));
const goat = { priceMin: 1.58, currency: "USD", retailers: [{ price: 1.407, currency: "EUR" }] };
check("misread store and catalogue price → no price", !p.hasPrice(p.itemPrice(goat)));
check("no price → range has none either", same(p.itemPriceRange(goat), { min: { amount: 0, currency: "USD" }, max: { amount: 0, currency: "USD" } }));
const mixedBad = { priceMin: 300, currency: "USD", retailers: [{ price: 2.5, currency: "USD" }, { price: 310, currency: "USD" }] };
check("$2.50 next to $310 → $310 wins", same(p.itemPrice(mixedBad), { amount: 310, currency: "USD" }));
check("total skips a piece with no price", p.totalUsd([goat, { priceMin: 100, currency: "USD" }], inUsd) === 100);

// ── G2-128: every currency a store can price in is converted ──────────────
// H&M shorts at A$34.99 read "$35" on the card, fell out of the outfit's total
// and were added to the bag as $34.99. lib/currency's table now holds every
// code the importer accepts, and a code no table knows is no price at all.
const cur = await import(path.join(ROOT, "src/lib/currency.ts"));
const fs = await import("node:fs");
const fieldsSrc = fs.readFileSync(path.join(ROOT, "src/lib/server/product-fields.ts"), "utf8");
const isoBlock = fieldsSrc.match(/const ISO_CODES = new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? "";
const importable = [...isoBlock.matchAll(/"([A-Z]{3})"/g)].map((m) => m[1]);
const missing = importable.filter((c) => c !== "USD" && !(cur.DISPLAY_FALLBACK_RATES[c] > 0));
check(`every importable currency has a rate (${importable.length} codes${missing.length ? `, missing ${missing}` : ""})`,
  importable.length > 20 && missing.length === 0);
const shorts = { priceMin: 34.99, currency: "USD", retailers: [{ price: 34.99, currency: "AUD" }] };
const audUsd = cur.fallbackToUsd(34.99, "AUD");
check("A$34.99 ≈ $23", Math.round(audUsd) === 23);
check("A$34.99 is printed as $23, not $35", cur.applyFormat(34.99, "USD", cur.DISPLAY_FALLBACK_RATES, "AUD") === "$23");
check("outfit total adds A$34.99 as ≈ $23",
  Math.round(p.totalUsd([shorts, { priceMin: 100, currency: "USD" }], cur.fallbackToUsd)) === 123);
const odd = { priceMin: 35, currency: "XYZ" };
check("unknown currency → no price, not $35", same(p.itemPrice(odd, cur.fallbackToUsd), { amount: 0, currency: "XYZ" }));
check("unknown currency adds nothing to a total", p.totalUsd([odd, { priceMin: 100, currency: "USD" }], cur.fallbackToUsd) === 100);
check("unknown currency printed in its own code", cur.applyFormat(35, "USD", cur.DISPLAY_FALLBACK_RATES, "XYZ") === "35 XYZ");

// ── priceRangeText ──────────────────────────────────────────────────────────
check("equal ends → one price", p.priceRangeText("$2,854", "$2,854") === "$2,854");
check("different ends → range", p.priceRangeText("$916", "$1,319") === "$916–$1,319");

// ── storeCountText / formatCount ────────────────────────────────────────────
check("1 store", p.storeCountText(1) === "1 store");
check("2 stores", p.storeCountText(2) === "2 stores");
check("uk 1 магазин", p.storeCountText(1, "uk") === "1 магазин");
check("uk 3 магазини", p.storeCountText(3, "uk") === "3 магазини");
check("uk 5 магазинів", p.storeCountText(5, "uk") === "5 магазинів");
check("uk 11 магазинів", p.storeCountText(11, "uk") === "11 магазинів");
check("uk 21 магазин", p.storeCountText(21, "uk") === "21 магазин");
check("14318 → 14,318", p.formatCount(14318) === "14,318");
check("uk 14318 has a separator", /^14\s318$/u.test(p.formatCount(14318, "uk")));

// ── formatters made once, not per price (G2-153) ────────────────────────────
// The same strings as when every call built its own Intl.NumberFormat
// (outputs taken before the change; " " is Ukrainian's thin space).
const c = await import(path.join(ROOT, "src/lib/currency.ts"));
const fxr = { EUR: 0.92, UAH: 41.3, JPY: 151 };
const NB = " ";
const sample = (l) => [
  c.applyFormat(1016, "USD", fxr, "USD", l),
  c.applyFormat(49, "UAH", fxr, "EUR", l),
  c.applyFormat(14318.4, "JPY", fxr, "USD", l),
  c.applyFormat(1234.567, "USD", fxr, "XYZ", l),
  p.formatCount(14318, l),
];
check("en prices print as before", same(sample("en"), ["$1,016", "2,200 ₴", "¥2,162,078", "1,234.57 XYZ", "14,318"]));
check("uk prices print as before",
  same(sample("uk"), [`$1${NB}016`, `2${NB}200 ₴`, `¥2${NB}162${NB}078`, `1${NB}234,57 XYZ`, `14${NB}318`]));
{
  const Real = Intl.NumberFormat;
  let made = 0;
  Intl.NumberFormat = function (...a) { made++; return new Real(...a); };
  try {
    for (let i = 0; i < 500; i++) {
      for (const l of ["en", "uk"]) {
        c.applyFormat(i * 3.7, "EUR", fxr, "UAH", l);
        c.applyFormat(i, "USD", fxr, "XYZ", l);
        p.formatCount(i, l);
        p.storeCountText(i, l);
      }
    }
  } finally {
    Intl.NumberFormat = Real;
  }
  check(`2000 prices and counts reuse their formatters (made ${made})`, made === 0);
}

// G2-164: whole numbers are grouped by hand, without Intl.NumberFormat (the
// first one a page builds costs a phone 50–65 ms). They must print exactly as
// Intl does, or the server's HTML and the browser's render disagree.
{
  const nums = [0, 7, 42, 999, 1000, 1016, 9999, 10000, 14318, 99999, 100000, 123456, 999999, 1000000, 2162078, 123456789, Number.MAX_SAFE_INTEGER];
  for (let i = 0; i < 2000; i++) nums.push(Math.floor(Math.random() * 10 ** (1 + (i % 12))));
  const bad = [];
  for (const n of nums) {
    for (const [l, tag] of [["en", "en-US"], ["uk", "uk-UA"]]) {
      const want = new Intl.NumberFormat(tag, { maximumFractionDigits: 0 }).format(n);
      if (c.groupDigits(n, l) !== want || p.formatCount(n, l) !== want) bad.push(`${l} ${n}`);
    }
  }
  check(`whole numbers group exactly as Intl prints them (${nums.length * 2} cases${bad.length ? `, wrong: ${bad.slice(0, 5).join("; ")}` : ""})`, bad.length === 0);
  check("fractions, negatives and -0 still go to Intl", c.groupDigits(1.5, "en") === null && c.groupDigits(-5, "en") === null && c.groupDigits(-0, "en") === null);

  const Real = Intl.NumberFormat;
  let made = 0;
  Intl.NumberFormat = function (...a) { made++; return new Real(...a); };
  try {
    // A fresh copy of both modules: no formatter cached from the checks above.
    const fresh = `?fresh=${Date.now()}`;
    const c2 = await import(path.join(ROOT, "src/lib/currency.ts") + fresh);
    const p2 = await import(path.join(ROOT, "src/lib/price.ts") + fresh);
    for (const l of ["en", "uk"]) {
      c2.applyFormat(1016, "USD", fxr, "USD", l);
      c2.applyFormat(49, "EUR", fxr, "EUR", l);
      p2.formatCount(14318, l);
    }
  } finally {
    Intl.NumberFormat = Real;
  }
  check(`whole prices and counts build no NumberFormat at all (made ${made})`, made === 0);
}

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nall price checks passed");
