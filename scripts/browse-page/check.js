// G2-171: the catalogue's page number in the address.
//
// On a phone (390) and a laptop (1280): from /browse?sort=price-desc picks
// page 2, then checks that the address says ?page=2 as a new history entry,
// that a reload and a link open page 2, that Back is page 1 of the same list
// and Forward page 2 again, that a new sort drops the number (no new entry),
// that "Show more" leaves the address alone, and that page 1 is never written.
//
// Runs against the site screens stand (scripts/site-screens/setup.sh), whose
// demo catalogue has two pages:
//   NODE_PATH=<stand>/pw/node_modules BASE=http://localhost:3200 \
//     node scripts/browse-page/check.js --out=DIR
// (CHROMIUM=/path/to/chrome to use another browser.)
// Prints a JSON report and exits 1 when a check fails.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const BASE = process.env.BASE || "http://localhost:3200";
const OUT = args.out || "/tmp/browse-page";
fs.mkdirSync(OUT, { recursive: true });

const report = { base: BASE, checks: [] };
const check = (name, ok, detail) => report.checks.push({ name, ok: Boolean(ok), detail });

const settle = (page) => page.waitForLoadState("networkidle").catch(() => {}).then(() => page.waitForTimeout(700));
const pathOf = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };
const historyLength = (page) => page.evaluate(() => history.length);

/** The page number the pagination marks as current, and the first card's link. */
async function where(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Pages"]');
    const visible = (el) => el && el.getClientRects().length > 0;
    let current = null;
    if (nav) {
      for (const b of nav.querySelectorAll("button")) {
        if (!visible(b) || !/^\d+$/.test(b.textContent.trim())) continue;
        if (b.getAttribute("aria-current") === "page" || b.className.includes("bg-[var(--foreground)]")) current = Number(b.textContent.trim());
      }
    }
    const first = [...document.querySelectorAll('main a[href^="/product/"]')].find(visible);
    const cards = new Set([...document.querySelectorAll('main a[href^="/product/"]')].filter(visible).map((a) => a.getAttribute("href"))).size;
    return { current, first: first ? first.getAttribute("href") : null, cards };
  });
}

async function pageButton(page, n) {
  return page.locator('nav[aria-label="Pages"] button').filter({ hasText: new RegExp(`^${n}$`) }).filter({ visible: true }).first();
}

async function run(browser, label, vp) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: 1,
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("goo-cookie-consent", "declined"); } catch {}
  });
  const page = await ctx.newPage();
  const r = (report[label] = {});
  const start = "/browse?sort=price-desc";

  await page.goto(BASE + start); await settle(page);
  r.page1 = await where(page);
  const len0 = await historyLength(page);
  check(`${label}: starts on page 1, address untouched`, r.page1.current === 1 && pathOf(page) === start, { url: pathOf(page), ...r.page1 });

  await (await pageButton(page, 2)).click(); await settle(page);
  r.page2 = await where(page);
  r.urlPage2 = pathOf(page);
  check(`${label}: "2" writes ?page=2`, r.urlPage2 === start + "&page=2" && r.page2.current === 2, { url: r.urlPage2, ...r.page2 });
  check(`${label}: "2" is a new history entry`, (await historyLength(page)) === len0 + 1, { before: len0, after: await historyLength(page) });
  check(`${label}: page 2 shows other cards`, r.page2.first && r.page2.first !== r.page1.first, { p1: r.page1.first, p2: r.page2.first });
  await page.screenshot({ path: path.join(OUT, `${label}-page2.png`) });

  await page.reload(); await settle(page);
  r.reload = await where(page);
  check(`${label}: reload opens page 2`, pathOf(page) === r.urlPage2 && r.reload.current === 2 && r.reload.first === r.page2.first, { url: pathOf(page), ...r.reload });

  await page.goBack(); await settle(page);
  r.back = await where(page);
  check(`${label}: Back is page 1 of the same list`, pathOf(page) === start && r.back.current === 1 && r.back.first === r.page1.first, { url: pathOf(page), ...r.back });

  await page.goForward(); await settle(page);
  r.forward = await where(page);
  check(`${label}: Forward is page 2 again`, pathOf(page) === r.urlPage2 && r.forward.current === 2 && r.forward.first === r.page2.first, { url: pathOf(page), ...r.forward });

  // Arrows: back to page 1 by "Previous page" — page 1 is not written.
  await page.getByRole("button", { name: "Previous page" }).filter({ visible: true }).first().click(); await settle(page);
  r.prev = await where(page);
  check(`${label}: "Previous page" to page 1 leaves page out`, pathOf(page) === start && r.prev.current === 1, { url: pathOf(page), ...r.prev });
  await page.goBack(); await settle(page);
  check(`${label}: Back from the arrow is page 2`, pathOf(page) === r.urlPage2 && (await where(page)).current === 2, { url: pathOf(page) });

  // A new sort on page 2 starts from page 1, in place.
  const lenBeforeSort = await historyLength(page);
  const sortChoice = page.getByRole("button", { name: /^Price: low to high$/ }).filter({ visible: true });
  if (!(await sortChoice.count())) {
    const opener = vp.mobile
      ? page.getByRole("button", { name: /^Filter and sort/ })
      : page.getByRole("button", { name: /^(Sort|Filters?)\b/ }).filter({ visible: true }).first();
    await opener.click(); await page.waitForTimeout(600);
  }
  await page.getByRole("button", { name: /^Price: low to high$/ }).filter({ visible: true }).first().click(); await settle(page);
  if (vp.mobile) {
    const show = page.getByRole("button", { name: /^Show / }).filter({ visible: true });
    if (await show.count()) { await show.first().click(); await settle(page); }
  }
  r.sorted = await where(page);
  r.urlSorted = pathOf(page);
  check(`${label}: a new sort drops the page, no new entry`, r.urlSorted === "/browse?sort=price-asc" && (await historyLength(page)) === lenBeforeSort,
    { url: r.urlSorted, before: lenBeforeSort, after: await historyLength(page), ...r.sorted });

  // Back from the re-sorted entry: page 1 of the list it came from.
  await page.goBack(); await settle(page);
  r.backAfterSort = await where(page);
  check(`${label}: Back after a new sort is the list before it`, pathOf(page) === start && r.backAfterSort.current === 1 && r.backAfterSort.first === r.page1.first,
    { url: pathOf(page), ...r.backAfterSort });

  // A link to page 2, opened fresh.
  const friend = await ctx.newPage();
  await friend.goto(BASE + r.urlPage2); await settle(friend);
  r.link = await where(friend);
  check(`${label}: a link to page 2 opens page 2`, pathOf(friend) === r.urlPage2 && r.link.current === 2 && r.link.first === r.page2.first, { url: pathOf(friend), ...r.link });
  // The server's HTML already holds page 2's cards.
  const html = await (await friend.request.get(BASE + r.urlPage2)).text();
  check(`${label}: the server renders page 2`, html.includes(`href="${r.page2.first}"`), r.page2.first);
  await friend.close();

  // "Show more" appends, and leaves the address alone.
  await page.goto(BASE + start); await settle(page);
  const before = await where(page);
  const lenMore = await historyLength(page);
  await page.getByRole("button", { name: "Show more", exact: true }).filter({ visible: true }).first().click(); await settle(page);
  const after = await where(page);
  check(`${label}: "Show more" appends, address unchanged`, pathOf(page) === start && after.cards > before.cards && (await historyLength(page)) === lenMore,
    { url: pathOf(page), before: before.cards, after: after.cards });

  await ctx.close();
}

(async () => {
  // CHROMIUM: a browser of its own, when playwright-core's is not installed.
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    await run(browser, "phone", { width: 390, height: 844, mobile: true });
    await run(browser, "laptop", { width: 1280, height: 800, mobile: false });
    // Search engines: page 2 is kept out like any other filtered view.
    const meta = async (p) => {
      const html = await (await fetch(BASE + p)).text();
      return {
        canonical: (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1] || null,
        robots: (html.match(/<meta name="robots" content="([^"]+)"/) || [])[1] || null,
      };
    };
    report.meta = { browse: await meta("/browse"), page2: await meta("/browse?page=2"), sorted: await meta("/browse?sort=price-desc") };
    check("meta: /browse?page=2 is noindex like any filtered view", report.meta.page2.robots === report.meta.sorted.robots && report.meta.page2.canonical === report.meta.sorted.canonical, report.meta);
  } catch (e) {
    check("ran to the end", false, String(e && e.stack || e));
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.checks.every((c) => c.ok) ? 0 : 1);
})();
