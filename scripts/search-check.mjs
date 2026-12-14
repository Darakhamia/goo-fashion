// Checks the catalogue search (G2-111) against a running site:
//
//   node scripts/search-check.mjs                     # prod, https://goo-fashion.com
//   node scripts/search-check.mjs http://localhost:3000
//
// Asks /api/products/list (surface=browse, as /browse does) for each query
// below and prints how many pieces it found and how long the answer took.
// Each answer is asked twice: the first time the server works it out, the
// second it comes from the server's own memory of recent answers — both are
// printed. A cache-busting `limit` keeps the CDN out of the first one.
// Exits 1 when a query finds fewer pieces than it should, a different number
// of pieces than the word it stands for (`same`), any piece when it should find
// none (`none`), or (`not`) pieces it should not.

const BASE = (process.argv[2] ?? "https://goo-fashion.com").replace(/\/$/, "");

/**
 * query → least pieces it must find (`brand`: all of that brand's pieces;
 * `same`: exactly as many as that query finds).
 */
const QUERIES = [
  // Several words, in any order, across brand, name, category and subcategory.
  { q: "black boots", min: 1 },
  { q: "New Rock Black Boots", min: 1 },
  { q: "new rock", brand: "New Rock" },
  { q: "nike hoodie", min: 1 },
  { q: "hoodie nike", min: 1 },
  { q: "burberry coat", min: 1 },
  { q: "burberry trench", min: 1 },
  { q: "ugg boots", min: 1 },
  { q: "nike tech", min: 1 },
  { q: "zip hoodie", min: 1 },
  // One typo in a brand.
  { q: "burbery", min: 1 },
  { q: "new rok", min: 1 },
  // One typo in a word for a kind of piece (G2-127): finds what the right word finds.
  { q: "hodie", same: "hoodie" },
  { q: "sneekers", same: "sneakers" },
  { q: "jaket", same: "jacket" },
  { q: "trousrs", same: "trousers" },
  { q: "sweter", same: "sweater" },
  { q: "nike hodie", same: "nike hoodie" },
  // A word written several ways is one word (G2-127); "t-shirt" no longer
  // finds polo shirts ("t" and "shirt" apart, "t" from "tops").
  { q: "tshirt", same: "t-shirt" },
  { q: "t shirt", same: "t-shirt" },
  { q: "tee shirt", same: "t-shirt" },
  { q: "t-shirt", min: 1, not: /\bpolo shirts?\b/i, but: /t-?shirt|\btee\b|tshirt/i },
  // Ukrainian words for the main kinds of pieces.
  { q: "кросівки", min: 1 },
  { q: "худі", min: 1 },
  { q: "куртка", min: 1 },
  { q: "сукня", min: 1 },
  { q: "білого", min: 1 },
  { q: "сірого", min: 1 },
  // Article codes: digits are found anywhere in a word ("994" → "M994C19").
  { q: "994", min: 1 },
  // Single words that always worked.
  { q: "nike", min: 1 },
  { q: "hoodie", min: 1 },
  // A plural cut too short found the wrong pieces (review of #1134): no piece
  // found may match `not` unless it also matches `but`.
  { q: "shoes", min: 1, not: /\bsho(rts?|ulder)/i, but: /shoe/i },
  { q: "tees", min: 1, not: /\btech\b/i, but: /\btee/i },
  { q: "hermes", min: 1, not: /herman/i, but: /herm[eè]s/i },
  { q: "boss", min: 0, not: /boston/i, but: /boss/i },
  { q: "vans", min: 1, not: /vanessa/i, but: /\bvans\b/i },
  // Only signs: nothing to look for, so nothing found — not the whole
  // catalogue (G2-173).
  { q: '"<>&', none: true },
  { q: "&", none: true },
  // Past 100 characters the server cuts the query, as the field does (G2-173).
  { q: `hoodie${" ".repeat(100)}zzzzzz`, same: "hoodie" },
];

/** Every piece a query finds, page by page: brand, name, category, subcategory. */
async function allFound(q) {
  const found = [];
  for (let offset = 0; ; offset += 200) {
    const params = new URLSearchParams({ surface: "browse", q, offset: String(offset), limit: "200" });
    const res = await fetch(`${BASE}/api/products/list?${params}`);
    if (!res.ok) throw new Error(`${res.status} for ${params}`);
    const body = await res.json();
    for (const { product: p } of body.items) found.push([p.brand, p.name, p.category, p.subcategory].join(" | "));
    if (offset + 200 >= body.total || offset >= 4000) return found;
  }
}

async function count(params) {
  const started = performance.now();
  const res = await fetch(`${BASE}/api/products/list?${params}`, { headers: { "cache-control": "no-cache" } });
  const ms = Math.round(performance.now() - started);
  if (!res.ok) throw new Error(`${res.status} for ${params}`);
  const body = await res.json();
  return { total: body.total, ms };
}

const bust = Date.now() % 1000;
let failed = 0;
const times = [];
for (const { q, min, brand, same, none, not, but } of QUERIES) {
  const params = new URLSearchParams({ surface: "browse", q, limit: String(20 + bust % 7) });
  const first = await count(params);
  const again = await count(params);
  let need = min ?? 1;
  if (brand) {
    const all = await count(new URLSearchParams({ surface: "browse", brand, limit: "1" }));
    need = all.total;
  }
  if (same) need = (await count(new URLSearchParams({ surface: "browse", q: same, limit: "1" }))).total;
  const wrong = not ? (await allFound(q)).filter((text) => not.test(text) && !but.test(text)) : [];
  const ok = none
    ? first.total === 0
    : (same ? first.total === need && need > 0 : first.total >= need) && !wrong.length;
  if (!ok) failed++;
  times.push(first.ms);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${JSON.stringify(q).padEnd(24)} ${String(first.total).padStart(6)} found` +
      `${none ? " (should find none)" : ""}${brand ? ` (brand has ${need})` : ""}${same ? ` (${JSON.stringify(same)} finds ${need})` : ""}` +
      `   ${first.ms} ms, again ${again.ms} ms` +
      (wrong.length ? `\n     should not find: ${wrong.slice(0, 3).join(" ; ")}` : ""),
  );
}
times.sort((a, b) => a - b);
console.log(`\nmedian first answer ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`);
console.log(failed ? `${failed} queries found too little or the wrong pieces` : "all queries found the right pieces");
process.exit(failed ? 1 : 0);
