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
// Exits 1 when a query finds fewer pieces than it should.

const BASE = (process.argv[2] ?? "https://goo-fashion.com").replace(/\/$/, "");

/** query → least pieces it must find (`brand`: all of that brand's pieces). */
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
  // Ukrainian words for the main kinds of pieces.
  { q: "кросівки", min: 1 },
  { q: "худі", min: 1 },
  { q: "куртка", min: 1 },
  { q: "сукня", min: 1 },
  // Single words that always worked.
  { q: "nike", min: 1 },
  { q: "hoodie", min: 1 },
];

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
for (const { q, min, brand } of QUERIES) {
  const params = new URLSearchParams({ surface: "browse", q, limit: String(20 + bust % 7) });
  const first = await count(params);
  const again = await count(params);
  let need = min ?? 1;
  if (brand) {
    const all = await count(new URLSearchParams({ surface: "browse", brand, limit: "1" }));
    need = all.total;
  }
  const ok = first.total >= need;
  if (!ok) failed++;
  times.push(first.ms);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${JSON.stringify(q).padEnd(24)} ${String(first.total).padStart(6)} found` +
      `${brand ? ` (brand has ${need})` : ""}   ${first.ms} ms, again ${again.ms} ms`,
  );
}
times.sort((a, b) => a - b);
console.log(`\nmedian first answer ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`);
console.log(failed ? `${failed} queries found too little` : "all queries found pieces");
process.exit(failed ? 1 : 0);
