// Do a page's head and its body name the same price? (G2-107)
//
//   node scripts/price-agree-check.mjs [--base=https://goo-fashion.com] [--products=10] [--outfits=5]
//                                      [--ids=product:<id>,outfit:<id>,…]
//
// For each product page: the price in <title>, in the meta description, in the
// JSON-LD offer (lowPrice or price) and the page's "From $X" — once as the
// first HTML has it (JavaScript off: what a crawler reads) and once after the
// browser has loaded live rates (JavaScript on: what a visitor reads). For
// each outfit page: the price in <title> and the "Total" the page prints, the
// same two ways. Every figure must be the same. Pages come from the site's own
// sitemap, spread evenly over it. Exits 1 if any page disagrees.
//
// Uses the preinstalled Playwright; reads only public pages.
import { createRequire } from "node:module";

// require() so the globally installed Playwright resolves (NODE_PATH), as in guest-console-check.
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const BASE = arg("base", "https://goo-fashion.com").replace(/\/$/, "");
const N_PRODUCTS = Number(arg("products", "10"));
const N_OUTFITS = Number(arg("outfits", "5"));
const IDS = arg("ids", "");

async function sitemapIds(kind) {
  const res = await fetch(`${BASE}/sitemap/${kind}s.xml`);
  const xml = await res.text();
  return [...xml.matchAll(new RegExp(`/${kind}/([0-9a-f-]{36})<`, "g"))].map((m) => m[1]);
}

/** n ids spread evenly over the list, so one run is not ten of one brand. */
function spread(list, n) {
  if (list.length <= n) return list;
  const step = list.length / n;
  return Array.from({ length: n }, (_, i) => list[Math.floor(i * step + step / 2)]);
}

const firstPrice = (text) => (text ?? "").match(/\$[\d,]+(?:\.\d+)?/)?.[0] ?? null;
const usd = (n) => `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n)}`;

/** What the page states, read from the DOM as it stands. */
function readPage(kind) {
  const head = {
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.content ?? "",
  };
  if (kind === "product") {
    let offer = null;
    for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(s.textContent);
        for (const d of Array.isArray(data) ? data : [data]) {
          if (d["@type"] === "Product" && d.offers) {
            const o = d.offers;
            offer = { price: o.lowPrice ?? o.price, currency: o.priceCurrency };
          }
        }
      } catch { /* not ours */ }
    }
    const from = [...document.querySelectorAll("body *")]
      .filter((el) => el.children.length === 0)
      .map((el) => el.textContent.trim())
      .find((t) => /^From \$[\d,]+$/.test(t));
    const h1 = document.querySelector("h1")?.textContent ?? "";
    return { ...head, offer, page: from ?? null, h1 };
  }
  const label = [...document.querySelectorAll("p")].find((p) => p.textContent.trim() === "Total");
  const total = label?.nextElementSibling?.firstChild?.textContent?.trim() ?? null;
  return { ...head, page: total };
}

async function check(browser, kind, id) {
  const url = `${BASE}/${kind}/${id}`;
  const out = { kind, id, url, views: {} };
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ javaScriptEnabled: js, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: js ? "networkidle" : "domcontentloaded", timeout: 60_000 });
    if (js) await page.waitForTimeout(1500);
    out.views[js ? "live" : "html"] = await page.evaluate(readPage, kind);
    await ctx.close();
  }
  const h = out.views.html;
  const figures = {
    title: firstPrice(h.title),
    page_html: firstPrice(h.page),
    page_live: firstPrice(out.views.live.page),
  };
  // The description names a price only when it has one to name (an outfit with
  // its own text does not).
  const d = firstPrice(h.description);
  if (d) figures.description = d;
  if (kind === "product" && h.offer) {
    figures.jsonld = h.offer.currency === "USD" ? usd(h.offer.price) : `${h.offer.price} ${h.offer.currency}`;
  }
  out.figures = figures;
  const values = Object.values(figures).filter(Boolean);
  out.agree = values.length > 0 && values.every((v) => v === values[0]) && Object.values(figures).every(Boolean);
  // No price anywhere (a product with no real price) also agrees.
  if (Object.values(figures).every((v) => !v)) out.agree = true;
  if (kind === "product") {
    out.brandless = !/ — /.test(h.title.replace(/ \| GOO Fashion$/, "")) ? "title has no brand part" : "";
  }
  return out;
}

const targets = [];
if (IDS) {
  for (const t of IDS.split(",")) {
    const [kind, id] = t.split(":");
    targets.push([kind, id]);
  }
} else {
  for (const id of spread(await sitemapIds("product"), N_PRODUCTS)) targets.push(["product", id]);
  for (const id of spread(await sitemapIds("outfit"), N_OUTFITS)) targets.push(["outfit", id]);
}

const browser = await chromium.launch();
let bad = 0;
for (const [kind, id] of targets) {
  try {
    const r = await check(browser, kind, id);
    if (!r.agree) bad++;
    console.log(`${r.agree ? "ok  " : "FAIL"} ${kind.padEnd(7)} ${id}  ${JSON.stringify(r.figures)}`);
    if (!r.agree) console.log(`     title: ${r.views.html.title}`);
  } catch (e) {
    bad++;
    console.log(`FAIL ${kind.padEnd(7)} ${id}  ${e.message.split("\n")[0]}`);
  }
}
await browser.close();
console.log(`\n${targets.length - bad}/${targets.length} pages agree (${BASE})`);
process.exit(bad ? 1 : 0);
