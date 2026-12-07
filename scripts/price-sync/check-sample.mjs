// G2-74: how many catalogue prices match the store today.
//
// Takes a fixed random sample of products from the public catalogue
// (goo-fashion.com/api/products/list), downloads each store page the way the
// daily price check does (src/lib/server/price-sync/), reads the price with
// the same code, and compares it with the price the site shows (the store's
// entry in `retailers`). Gentle: one request per store every 1.5 s.
//
//   node --import ./scripts/collect-compare/reg.mjs scripts/price-sync/check-sample.mjs \
//     [--n=200] [--seed=74] [--site=https://goo-fashion.com] [--out=/tmp/price-check]
//
// Writes <out>/result.json (one line per product) and prints the summary:
// match share over all sampled products, over those whose page answered, and
// per store. Changes nothing anywhere.
import fs from "node:fs";

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
const N = Number(arg("n", 200));
const SEED = Number(arg("seed", 74));
const SITE = arg("site", "https://goo-fashion.com");
const OUT = arg("out", "/tmp/price-check");
fs.mkdirSync(OUT, { recursive: true });

const { readShopifyPrice, readHtmlPrice, shopifyJsonUrl, decidePrice } = await import("../../src/lib/server/price-sync/read-price.ts");
const { fetchStorePage } = await import("../../src/lib/server/price-sync/fetch-page.ts");

// ── catalogue ──
let items = [];
const cache = `${OUT}/catalog.json`;
if (fs.existsSync(cache)) items = JSON.parse(fs.readFileSync(cache, "utf8"));
else {
  for (let o = 0; ; o += 200) {
    let page;
    for (let t = 0; t < 5 && !page; t++) {
      const r = await fetch(`${SITE}/api/products/list?limit=200&offset=${o}`).catch(() => null);
      if (r?.ok) page = await r.json();
      else await new Promise((res) => setTimeout(res, 2000));
    }
    if (!page) throw new Error(`catalogue page ${o} did not load`);
    items.push(...page.items.map((x) => x.product));
    if (o + 200 >= page.total) break;
  }
  fs.writeFileSync(cache, JSON.stringify(items));
}

// ── sample: seeded shuffle of every store link ──
let s = SEED >>> 0;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const links = items.flatMap((p) => (p.retailers ?? []).filter((r) => r.url && r.price > 0).map((r) => ({ id: p.id, name: p.name, r })));
for (let i = links.length - 1; i > 0; i--) {
  const j = Math.floor(rnd() * (i + 1));
  [links[i], links[j]] = [links[j], links[i]];
}
const sample = links.slice(0, N);

// ── check, one queue per store ──
const host = (u) => new URL(u).hostname.replace(/^www\./, "");
const byHost = new Map();
for (const x of sample) byHost.set(host(x.r.url), [...(byHost.get(host(x.r.url)) ?? []), x]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const metaCurrency = new Map();
const results = [];

async function checkOne(x) {
  const url = x.r.url;
  const jsonUrl = shopifyJsonUrl(url);
  if (jsonUrl) {
    const h = host(url);
    const j = await fetchStorePage(jsonUrl, "json");
    await sleep(1500);
    let product;
    try { product = j.ok ? JSON.parse(j.body).product : undefined; } catch {}
    if (product) {
      if (!metaCurrency.has(h)) {
        const m = await fetchStorePage(`${new URL(url).origin}/meta.json`, "json");
        let cur;
        try { cur = m.ok ? JSON.parse(m.body).currency : undefined; } catch {}
        metaCurrency.set(h, cur);
        await sleep(1500);
      }
      const read = readShopifyPrice(product, metaCurrency.get(h));
      if (read?.price) return { found: read.price };
      if (read?.soldOut) return { fail: "sold_out", reason: "every variant sold out" };
    }
  }
  const page = await fetchStorePage(url, "html");
  if (!page.ok) return { fail: page.kind, reason: page.reason };
  const read = readHtmlPrice(page.body);
  if (read?.soldOut) return { fail: "sold_out", reason: "every offer sold out" };
  return read?.price ? { found: read.price } : { fail: "no_price", reason: "page states no price" };
}

await Promise.all(
  [...byHost.entries()].map(async ([h, list]) => {
    let blockedRun = 0;
    for (const x of list) {
      if (blockedRun >= 3) {
        results.push({ id: x.id, host: h, url: x.r.url, stored: x.r.price, storedCurrency: x.r.currency, fail: "blocked", reason: "skipped: store blocked 3 in a row" });
        continue;
      }
      const r = await checkOne(x);
      blockedRun = r.fail === "blocked" ? blockedRun + 1 : 0;
      const decision = r.found ? decidePrice({ price: x.r.price, currency: x.r.currency }, r.found) : null;
      results.push({ id: x.id, host: h, url: x.r.url, stored: x.r.price, storedCurrency: x.r.currency, ...r, decision });
      await sleep(1500);
    }
  }),
);

fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 1));
const match = (r) => r.decision?.kind === "same";
const answered = results.filter((r) => r.found);
const pct = (a, b) => (b ? `${Math.round((1000 * a) / b) / 10}%` : "—");
console.log(`sample ${results.length} links from ${items.length} products`);
console.log(`price matches: ${results.filter(match).length}/${results.length} = ${pct(results.filter(match).length, results.length)} of all; ${pct(answered.filter(match).length, answered.length)} of the ${answered.length} pages read`);
console.log(`would update: ${results.filter((r) => r.decision?.kind === "update").length}, hold for review: ${results.filter((r) => r.decision?.kind === "hold").length}`);
const fails = {};
for (const r of results) if (r.fail) fails[r.fail] = (fails[r.fail] ?? 0) + 1;
console.log("not read:", JSON.stringify(fails));
console.log("\nstore                          links  read  match");
for (const [h] of [...byHost.entries()].sort((a, b) => b[1].length - a[1].length)) {
  const rs = results.filter((r) => r.host === h);
  console.log(`${h.padEnd(30)} ${String(rs.length).padStart(5)} ${String(rs.filter((r) => r.found).length).padStart(5)} ${String(rs.filter(match).length).padStart(6)}`);
}
