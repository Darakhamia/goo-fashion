// Do a page's head and its body name the same price? (G2-107, G2-108)
//
//   node scripts/price-agree-check.mjs [--base=https://goo-fashion.com] [--products=10] [--outfits=5]
//                                      [--landings=5] [--styles=3] [--posts=1]
//                                      [--ids=home:/,product:<id>,outfit:<id>,landing:/brands/x,style:/outfits/x,post:/blog/x,…]
//
// For each product page: the price in <title>, in the meta description, in the
// JSON-LD offer (lowPrice or price) and the page's "From $X" ("$X" with one
// store, G2-145) — once as the first HTML has it (JavaScript off: what a
// crawler reads) and once after the browser has loaded live rates (JavaScript
// on: what a visitor reads). For each outfit page: the price in <title> and the "Total" the page prints, the
// same two ways. Every figure must be the same.
//
// G2-108 — pages that quote a range over their cards:
// - a category or brand page (/c/…, /brands/…): the low end of "priced from $X
//   to $Y" (or "at $X") in the meta description and in the opening paragraph
//   is the cheapest product card on the page;
// - an outfit style page (/outfits/…): the low end of "complete looks from $X"
//   is the cheapest outfit card;
// - a journal post: each "Shop this section" card's price is the price in its
//   product page's <title>.
// Both ways again (JavaScript off and on). Only pages that show every card on
// one screen are taken — on a page with "next page" the cheapest card may sit
// on another page. Each such page's HTML response time is printed too
// (median per kind), to compare before and after a change.
//
// Pages come from the site's own sitemap (the homepage is always checked), spread evenly over it. Exits 1 if
// any page disagrees.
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
const N_LANDINGS = Number(arg("landings", "5"));
const N_STYLES = Number(arg("styles", "3"));
const N_POSTS = Number(arg("posts", "1"));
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
    // The price line over the tax note ("[Price varies by retailer · ]All prices
    // include tax"): "From $X", or just "$X" when the stores ask one price
    // (G2-145, G2-165). Not any "$" on the page — the store
    // rows carry prices too.
    const priceLine = /^(?:From )?\$[\d,]+(?:\.\d+)?$/;
    const note = [...document.querySelectorAll("p")].find((p) => p.textContent.trim().endsWith("All prices include tax"));
    const line = note?.previousElementSibling?.textContent.trim();
    const from = line && priceLine.test(line) ? line : undefined;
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

/** Every page path a sitemap file lists, e.g. "/brands/acne-studios". */
async function sitemapPaths(file) {
  const xml = await (await fetch(`${BASE}/sitemap/${file}.xml`)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}

const toNumber = (label) => Number(label.replace(/[$,]/g, ""));

/** The page's HTML and how long the server took to send it, in ms. */
async function timedHtml(path) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${path}`);
  const html = await res.text();
  return { ok: res.ok, html, ms: Math.round(performance.now() - t0) };
}

/** Every card on the page is on this page: no "page 2", no "See all N". */
const onePage = (html) => !/[?&]page=2\b/.test(html) && !/See all \d+ in the catalog/.test(html);

/** What a range page states: the low end in its description and its intro, and its cards' prices. */
function readRangePage(cardHref) {
  const description = document.querySelector('meta[name="description"]')?.content ?? "";
  const intro =
    [...document.querySelectorAll("p")]
      .map((p) => p.textContent.trim())
      .find((t) => / (priced from|at|complete looks? (from|for)) \$[\d,]+/.test(t)) ?? "";
  const cards = [...document.querySelectorAll(`a[href^="${cardHref}"]`)]
    .flatMap((a) => [...a.querySelectorAll("*")].filter((el) => el.children.length === 0))
    .map((el) => el.textContent.trim())
    .filter((t) => /^\$[\d,]+$/.test(t));
  return { description, intro, cards };
}

/** A category, brand or outfit style page: its low end is its cheapest card. */
async function checkRange(browser, kind, path) {
  const cardHref = kind === "style" ? "/outfit/" : "/product/";
  const out = { kind, id: path, views: {} };
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ javaScriptEnabled: js, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}${path}`, { waitUntil: js ? "networkidle" : "domcontentloaded", timeout: 60_000 });
    if (js) await page.waitForTimeout(1500);
    out.views[js ? "live" : "html"] = await page.evaluate(readRangePage, cardHref);
    await ctx.close();
  }
  const cheapestCard = (v) => (v.cards.length ? usd(Math.min(...v.cards.map(toNumber))) : null);
  const h = out.views.html;
  out.figures = {
    description: firstPrice(h.description),
    intro: firstPrice(h.intro),
    cheapest_card_html: cheapestCard(h),
    cheapest_card_live: cheapestCard(out.views.live),
  };
  const values = Object.values(out.figures);
  out.agree = values.every(Boolean) && values.every((v) => v === values[0]);
  // A page with no price anywhere (no card prices, no range) also agrees.
  if (values.every((v) => !v)) out.agree = true;
  return out;
}

/** A journal post: each "Shop this section" card names its product page's price. */
async function checkPost(browser, path) {
  const out = { kind: "post", id: path, views: {} };
  const cardsOf = () =>
    [...document.querySelectorAll('a[href^="/product/"]')]
      .map((a) => {
        const price = [...a.querySelectorAll("span")].map((s) => s.textContent.trim()).find((t) => /^\$[\d,]+$/.test(t));
        return price ? { id: a.getAttribute("href").split("/")[2], price } : null;
      })
      .filter(Boolean);
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ javaScriptEnabled: js, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}${path}`, { waitUntil: js ? "networkidle" : "domcontentloaded", timeout: 60_000 });
    out.views[js ? "live" : "html"] = await page.evaluate(cardsOf);
    await ctx.close();
  }
  const cards = new Map();
  for (const c of [...out.views.html, ...out.views.live]) cards.set(`${c.id} ${c.price}`, c);
  const figures = {};
  let agree = cards.size > 0;
  for (const c of cards.values()) {
    const html = await (await fetch(`${BASE}/product/${c.id}`)).text();
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    const product = firstPrice(title);
    figures[c.id.slice(0, 8)] = `${c.price} / ${product}`;
    if (c.price !== product) agree = false;
  }
  out.figures = figures;
  out.agree = agree;
  return out;
}

/** The homepage's "Our pick": its "from $X" is the outfit page's "Total" low end. */
async function checkHome(browser) {
  const out = { kind: "home", id: "/", views: {} };
  const readPick = () => {
    for (const a of document.querySelectorAll('a[href^="/outfit/"]')) {
      if (![...a.querySelectorAll("span")].some((s) => s.textContent.trim() === "Our pick")) continue;
      const from = [...a.querySelectorAll("p")].map((p) => p.textContent).find((t) => / · from \$/.test(t)) ?? "";
      return { id: a.getAttribute("href").split("/")[2], from: from.match(/from (\$[\d,]+)/)?.[1] ?? null };
    }
    return null;
  };
  for (const js of [false, true]) {
    const ctx = await browser.newContext({ javaScriptEnabled: js, viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: js ? "networkidle" : "domcontentloaded", timeout: 60_000 });
    if (js) await page.waitForTimeout(1500);
    out.views[js ? "live" : "html"] = await page.evaluate(readPick);
    await ctx.close();
  }
  const pick = out.views.html ?? out.views.live;
  if (!pick) {
    // No look on the homepage: nothing to disagree.
    out.figures = {};
    out.agree = true;
    return out;
  }
  const outfit = await check(browser, "outfit", pick.id);
  out.id = `/ → /outfit/${pick.id}`;
  out.figures = {
    home_html: out.views.html?.from ?? null,
    home_live: out.views.live?.from ?? null,
    outfit_html: outfit.figures.page_html,
    outfit_live: outfit.figures.page_live,
  };
  const values = Object.values(out.figures);
  out.agree = values.every(Boolean) && values.every((v) => v === values[0]);
  return out;
}

/** Up to n paths from the list, spread over it, that show every card on one page; with their response times. */
async function pickOnePage(paths, n, times) {
  const picked = [];
  for (const path of spread(paths, Math.max(n * 4, n))) {
    if (picked.length >= n) break;
    const { ok, html, ms } = await timedHtml(path);
    if (!ok || !onePage(html)) continue;
    picked.push(path);
    times.push(ms);
  }
  return picked;
}

const targets = [];
const times = { landing: [], style: [], post: [] };
if (IDS) {
  for (const t of IDS.split(",")) {
    const i = t.indexOf(":");
    const [kind, id] = [t.slice(0, i), t.slice(i + 1)];
    targets.push([kind, id]);
    if (times[kind]) times[kind].push((await timedHtml(id)).ms);
  }
} else {
  targets.push(["home", "/"]);
  for (const id of spread(await sitemapIds("product"), N_PRODUCTS)) targets.push(["product", id]);
  for (const id of spread(await sitemapIds("outfit"), N_OUTFITS)) targets.push(["outfit", id]);
  const landings = (await sitemapPaths("brands")).filter((p) => p.startsWith("/c/") || p.startsWith("/brands/"));
  const styles = (await sitemapPaths("outfits")).filter((p) => p.startsWith("/outfits/"));
  for (const p of await pickOnePage(landings, N_LANDINGS, times.landing)) targets.push(["landing", p]);
  for (const p of await pickOnePage(styles, N_STYLES, times.style)) targets.push(["style", p]);
  if (N_POSTS > 0) {
    // Posts with at least one "Shop this section" card.
    const posts = (await sitemapPaths("pages")).filter((p) => /^\/blog\/[^/]+$/.test(p));
    let n = 0;
    for (const p of posts) {
      if (n >= N_POSTS) break;
      const { html, ms } = await timedHtml(p);
      if (!/Shop this section/.test(html)) continue;
      targets.push(["post", p]);
      times.post.push(ms);
      n++;
    }
  }
}

const browser = await chromium.launch();
let bad = 0;
for (const [kind, id] of targets) {
  try {
    const r =
      kind === "landing" || kind === "style"
        ? await checkRange(browser, kind, id)
        : kind === "post"
          ? await checkPost(browser, id)
          : kind === "home"
            ? await checkHome(browser)
          : await check(browser, kind, id);
    if (!r.agree) bad++;
    console.log(`${r.agree ? "ok  " : "FAIL"} ${kind.padEnd(7)} ${id}  ${JSON.stringify(r.figures)}`);
    if (!r.agree && r.views.html?.title) console.log(`     title: ${r.views.html.title}`);
  } catch (e) {
    bad++;
    console.log(`FAIL ${kind.padEnd(7)} ${id}  ${e.message.split("\n")[0]}`);
  }
}
await browser.close();
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const [kind, xs] of Object.entries(times)) {
  if (xs.length) console.log(`time ${kind.padEnd(7)} median ${median(xs)} ms over ${xs.length} (${xs.join(", ")})`);
}
console.log(`\n${targets.length - bad}/${targets.length} pages agree (${BASE})`);
process.exit(bad ? 1 : 0);
