// Are the outfits out of /browse's pieces tab, and the same once they arrive? (G2-142)
//
//   NODE_PATH=$(npm root -g) node scripts/browse-outfits-check.mjs [--base=https://goo-fashion.com]
//
// - /browse HTML: no outfit cards or data in it, at most 250 KB;
// - /api/outfits: a cached public answer (s-maxage + stale-while-revalidate);
//   ?full=1 without an admin's sign-in is refused;
// - at 390 and 1280: on the pieces tab the outfits are fetched once while the
//   page is idle; opening the Outfits tab shows the same cards, with the same
//   prices, as /browse?view=outfits, and fetches nothing again.
// Exits 1 if anything fails. Uses the preinstalled Playwright; reads only public pages.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const BASE = arg("base", "https://goo-fashion.com").replace(/\/$/, "");
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✓" : "✗"} ${msg}`); if (!cond) fails++; };
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

const html = await (await fetch(`${BASE}/browse`)).text();
ok(!/\/outfit\/[^"\\]+/.test(html), `/browse HTML has no outfit cards or data`);
ok(html.length <= 250 * 1024, `/browse HTML ≤ 250 KB (${kb(html.length)})`);
const outfitsHtml = await (await fetch(`${BASE}/browse?view=outfits`)).text();
console.log(`  /browse?view=outfits HTML ${kb(outfitsHtml.length)}`);

const api = await fetch(`${BASE}/api/outfits`);
const cc = api.headers.get("cache-control") ?? "";
const body = await api.text();
ok(api.ok && /s-maxage=\d+/.test(cc) && /stale-while-revalidate=\d+/.test(cc), `/api/outfits cached (${cc}), ${kb(body.length)}`);
const list = JSON.parse(body);
ok(Array.isArray(list) && list.every((o) => o.description === "" && o.items.every((i) => i.product.images.length === 0)), `/api/outfits sends outfit cards (${list.length})`);
const full = await fetch(`${BASE}/api/outfits?full=1`);
ok(full.status === 401, `/api/outfits?full=1 refused without sign-in (${full.status})`);

const browser = await chromium.launch();
const cards = (page) => page.locator('a[href^="/outfit/"] h3, a[href^="/outfit/"][aria-label]');
for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  let calls = 0;
  page.on("request", (r) => { if (new URL(r.url()).pathname === "/api/outfits") calls++; });
  await page.goto(`${BASE}/browse`, { waitUntil: "networkidle" });
  await page.waitForTimeout(5000);
  ok(calls === 1, `${viewport.width}: outfits fetched once while idle on the pieces tab (${calls})`);
  await page.getByRole("button", { name: /^(outfits|образи)$/i }).first().click();
  await page.waitForSelector('a[href^="/outfit/"]', { timeout: 10000 });
  const n1 = await cards(page).count();
  const p1 = await page.locator('a[href^="/outfit/"] p').allInnerTexts();
  const other = await ctx.newPage();
  await other.goto(`${BASE}/browse?view=outfits`, { waitUntil: "networkidle" });
  const n2 = await cards(other).count();
  const p2 = await other.locator('a[href^="/outfit/"] p').allInnerTexts();
  ok(n1 > 0 && n1 === n2, `${viewport.width}: the tab and ?view=outfits show the same cards (${n1} / ${n2})`);
  ok(JSON.stringify(p1) === JSON.stringify(p2), `${viewport.width}: the same prices (${p1.slice(0, 3).join(" | ")})`);
  ok(calls === 1, `${viewport.width}: opening the tab fetched nothing again (${calls})`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `\n${fails} check(s) failed (${BASE})` : `\nall checks passed (${BASE})`);
process.exit(fails ? 1 : 0);
