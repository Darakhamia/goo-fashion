// What a guest sees (G2-80, docs/wiki/public-site.md): opens the home page,
// /browse, a product and a journal article in a fresh browser, without signing
// in, and lists every console error and uncaught exception. Then opens Saved
// and Profile and checks they land on our own /login with the way back.
//
//   NODE_PATH=$(npm root -g) node scripts/guest-console-check.mjs [--base=https://goo-fashion.com]
//
// Exits 1 on any console error or a wrong redirect. Read-only: it only loads pages.
import { createRequire } from "node:module";

// The preinstalled Playwright lives outside the project (NODE_PATH); only
// require() looks there.
const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const SETTLE_MS = 4000;

/** First link on `path` whose address starts with `prefix`. */
async function firstLink(browser, path, prefix) {
  const page = await browser.newPage();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
  const href = await page.$$eval(
    "a[href]",
    (as, p) => as.map((a) => a.getAttribute("href")).find((h) => h && h.startsWith(p) && h.length > p.length),
    prefix,
  );
  await page.close();
  return href;
}

(async () => {
  const browser = await chromium.launch();
  let failed = 0;

  const product = await firstLink(browser, "/browse", "/product/");
  const article = await firstLink(browser, "/blog", "/blog/");
  const pages = ["/", "/browse", product, article].filter(Boolean);
  if (pages.length < 4) {
    console.log(`could not find a product or an article link (product=${product}, article=${article})`);
    failed++;
  }

  for (const path of pages) {
    // A new context each time: no cookies, no storage, like a first visit.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
    // Prefetches of the links on screen run after load.
    await page.waitForTimeout(SETTLE_MS);
    await page.mouse.wheel(0, 20000);
    await page.waitForTimeout(SETTLE_MS);
    console.log(`${path}: ${errors.length} console error(s)`);
    for (const e of errors) console.log(`  - ${e.slice(0, 300)}`);
    failed += errors.length;
    await context.close();
  }

  for (const path of ["/saved", "/profile"]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    const url = new URL(page.url());
    const ok =
      url.origin === new URL(BASE).origin &&
      url.pathname.startsWith("/login") &&
      url.searchParams.get("redirect_url") === path;
    console.log(`${path} as a guest → ${page.url()} ${ok ? "ok" : "WRONG"}`);
    if (!ok) failed++;
    await context.close();
  }

  await browser.close();
  process.exit(failed ? 1 : 0);
})();
