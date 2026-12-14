#!/usr/bin/env node
/**
 * Category pages link to brands that open (G2-170): on /c/tops/bralettes four
 * of twelve "brand × subcategory" links were 404s — the brand's tops answered
 * to Bralettes on the category page, but none was filed under it, so
 * /brands/<brand>/bralettes had no page.
 *
 *   node scripts/brand-links-check/live.mjs https://goo-fashion.com
 *   node scripts/brand-links-check/live.mjs http://localhost:3000 --sitemap=https://goo-fashion.com
 *
 * Reads every /c/… address from the sitemap index, opens each, collects its
 * links to /brands/<brand>/<subcategory>, and opens every one of them once.
 * Pass: none answers 404 (or any status other than 200, 308 to a page that is
 * 200 counts as fine). Prints the count of pages and links and each broken
 * link with the page that has it; exit 1 when any is broken.
 */
const [base, ...rest] = process.argv.slice(2);
if (!base) {
  console.error("usage: brand-links-check/live.mjs <site> [--sitemap=<site>] [--concurrency=N]");
  process.exit(2);
}
const sitemapSite = rest.find((a) => a.startsWith("--sitemap="))?.slice(10) ?? base;
const concurrency = Number(rest.find((a) => a.startsWith("--concurrency="))?.slice(14) ?? 6);

async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { redirect: "follow" });
      return { status: res.status, text: res.ok ? await res.text() : "" };
    } catch (e) {
      if (i >= tries) return { status: 0, text: "", error: String(e) };
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

/** Runs `fn` over `items`, `concurrency` at a time. */
async function pool(items, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

const index = await get(new URL("/sitemap.xml", sitemapSite));
if (index.status !== 200) {
  console.error(`sitemap.xml: ${index.status}`);
  process.exit(1);
}
const maps = locs(index.text).filter((u) => u.endsWith(".xml"));
const urls = (await pool(maps, async (u) => locs((await get(u)).text))).flat();
const categories = [...new Set(urls.map((u) => new URL(u).pathname).filter((p) => p.startsWith("/c/")))];
if (!categories.length) {
  console.error("no /c/ pages in the sitemap");
  process.exit(1);
}

/** link → the first page that has it */
const links = new Map();
const badPages = [];
await pool(categories, async (path) => {
  const { status, text } = await get(new URL(path, base));
  if (status !== 200) return badPages.push(`${path}: ${status}`);
  for (const [, href] of text.matchAll(/href="(\/brands\/[^"/?#]+\/[^"/?#]+)"/g)) {
    if (!links.has(href)) links.set(href, path);
  }
});

const broken = [];
await pool([...links.keys()], async (href) => {
  const { status, error } = await get(new URL(href, base));
  if (status !== 200) broken.push(`${href} (on ${links.get(href)}): ${status || error}`);
});

console.log(`${categories.length} category pages, ${links.size} brand × subcategory links`);
for (const line of badPages) console.log(`page   ${line}`);
for (const line of broken.sort()) console.log(`broken ${line}`);
console.log(broken.length || badPages.length ? `FAIL: ${broken.length} broken links, ${badPages.length} pages not 200` : "OK: 0 broken");
process.exit(broken.length || badPages.length ? 1 : 0);
