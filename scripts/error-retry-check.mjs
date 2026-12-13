// "Try again" on the error page works once the connection is back (G2-140,
// docs/wiki/public-site.md). For each language (en, uk) it opens /browse as a
// guest, turns the network off in the browser, clicks the first product and
// checks:
//   - the error page talks about the connection, not "It's on us";
//   - "Try again" while still offline keeps our page (no browser offline screen);
//   - after the network is back, one "Try again" opens the product page.
//
//   NODE_PATH=$(npm root -g) node scripts/error-retry-check.mjs [--base=https://goo-fashion.com] [--shots=DIR]
//
// The broken page only appears in a production build: there the product
// page's data is already prefetched and only its script chunk fails to load.
// `next dev` instead falls back to a full page load and shows the browser's
// own offline screen. On the stand, build and start production in the copy
// that scripts/site-screens/setup.sh makes (see public-site.md).
//
// --shots saves the error page as DIR/<lang>-offline.png. Exits 1 on any
// failed check. Read-only: it only loads pages.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const SHOTS = opt.shots;
const TEXT = {
  en: { offline: "No connection", blame: "It's on us", retry: "Try again" },
  uk: { offline: "Немає зв'язку", blame: "наша провина", retry: "Спробувати ще раз" },
};

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const failures = [];
const check = (where, ok, what) => {
  console.log(`  ${ok ? "✓" : "✗"} ${what}`);
  if (!ok) failures.push(`${where}: ${what}`);
};

const browser = await chromium.launch();
for (const lang of ["en", "uk"]) {
  console.log(`${lang}:`);
  const t = TEXT[lang];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addCookies([{ name: "harness-guest", value: "1", url: BASE }]);
  await context.addInitScript((l) => {
    localStorage.setItem("goo-lang", l);
    localStorage.setItem("goo-cookie-consent", "declined");
  }, lang);
  const page = await context.newPage();
  await page.goto(`${BASE}/browse`, { waitUntil: "networkidle" });
  const link = page.locator('main a[href^="/product/"]').first();
  const href = await link.getAttribute("href");

  await context.setOffline(true);
  await link.click();
  const h1 = page.locator("main h1").first();
  await page.waitForFunction(
    (title) => document.querySelector("main h1")?.textContent?.includes(title),
    t.offline,
    { timeout: 15000 },
  ).catch(() => {});
  const body = await page.locator("main").innerText().catch(() => "");
  check(lang, body.includes(t.offline), `offline error page says "${t.offline}"`);
  check(lang, !body.includes(t.blame), `no "${t.blame}"`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${lang}-offline.png` });

  const retry = page.getByRole("button", { name: t.retry });
  if (!(await retry.count())) {
    check(lang, false, `no "${t.retry}" button on the error page`);
    await context.close();
    continue;
  }
  await retry.click();
  await page.waitForTimeout(1500);
  check(lang, page.url().startsWith(BASE) && (await retry.count()) === 1,
    "Try again while offline keeps the page (no browser offline screen)");

  await context.setOffline(false);
  await retry.click();
  await page.waitForURL(`${BASE}${href}`, { timeout: 15000 }).catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  const title = await h1.innerText().catch(() => "");
  check(lang, page.url() === `${BASE}${href}` && (await retry.count()) === 0 && title.length > 0,
    `after the network is back, one Try again opens ${href} ("${title}")`);
  await context.close();
}
await browser.close();

if (failures.length) {
  console.log(`\n${failures.length} failed:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nall checks passed");
