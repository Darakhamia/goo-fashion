// G2-91: the catalogue's filters in the address, and the category filter.
//
// Walks /browse on a phone (390) and a laptop (1280) the way a visitor does —
// Tops, Black, under $200, a designer — then reloads, and checks that the
// address holds the filters and the reload shows the same list. Also shoots
// an empty search and "Only my likes" for a guest.
//
// Runs against the site screens stand (scripts/site-screens/setup.sh):
//   NODE_PATH=<stand>/pw/node_modules BASE=http://localhost:3200 \
//     node scripts/browse-filters/check.js --out=DIR [--theme=dark|light]
// The guest step needs the stand's Clerk stub to read a `stand-guest=1`
// cookie; on a stand without it the step is skipped. Prints a JSON report and
// exits 1 when a check fails.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const BASE = process.env.BASE || "http://localhost:3200";
const OUT = args.out || "/tmp/browse-filters";
const THEME = args.theme || "dark";
fs.mkdirSync(OUT, { recursive: true });

const report = { base: BASE, phone: {}, laptop: {}, checks: [] };
const check = (name, ok, detail) => report.checks.push({ name, ok: Boolean(ok), detail });

async function newPage(browser, vp, extraCookies = []) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: 2, colorScheme: THEME,
  });
  if (extraCookies.length) await ctx.addCookies(extraCookies.map((c) => ({ ...c, url: BASE })));
  await ctx.addInitScript((theme) => {
    try { localStorage.setItem("goo-cookie-consent", "declined"); localStorage.setItem("goo-theme", theme); } catch {}
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    });
  }, THEME);
  const page = await ctx.newPage();
  return { ctx, page };
}

const settle = (page) => page.waitForLoadState("networkidle").catch(() => {}).then(() => page.waitForTimeout(600));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}--${THEME}.png`) });
const pathOf = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };

/** "24 pieces" under the bar, or the sheet's "Show 24 pieces". */
async function countText(page) {
  const sheet = page.getByRole("button", { name: /^Show [\d,.k]+ (piece|pieces)$/ });
  if (await sheet.count()) return (await sheet.first().innerText()).replace(/^Show /, "");
  const line = page.locator("p", { hasText: /^[\d,]+ pieces?$/ }).filter({ visible: true });
  if (await line.count()) return (await line.first().innerText()).trim();
  return null;
}

async function phone(browser) {
  const { ctx, page } = await newPage(browser, { width: 390, height: 844, mobile: true });
  await page.goto(BASE + "/browse"); await settle(page);
  await shot(page, "phone-1-start");

  await page.getByRole("button", { name: /^Filter and sort/ }).click(); await page.waitForTimeout(500);
  const sheet = page.getByRole("dialog");
  const before = await countText(page);
  await sheet.getByRole("button", { name: /^Tops/ }).first().click(); await settle(page);
  const afterTops = await countText(page);
  report.phone.countBeforeTops = before; report.phone.countAfterTops = afterTops;
  check("phone: tapping Tops changes the count", before !== afterTops, { before, afterTops });
  await shot(page, "phone-2-sheet-tops");
  // The old sheet only opened the group: pick it the way it asked for.
  const allTops = sheet.getByRole("button", { name: /^All tops$/ });
  if (await allTops.count()) { await allTops.click(); await settle(page); }

  await sheet.getByRole("button", { name: "Black", exact: true }).click(); await page.waitForTimeout(300);
  await sheet.getByRole("button", { name: "Under $200" }).click(); await page.waitForTimeout(300);
  const designer = sheet.locator("section", { has: page.getByRole("heading", { name: "Designer" }) })
    .getByRole("button").filter({ hasNotText: /more|fewer/i }).first();
  report.phone.designer = (await designer.innerText()).trim();
  await designer.click(); await settle(page);
  report.phone.badge = await page.getByRole("button", { name: /^Filter and sort/ }).getAttribute("aria-label");
  const filtered = await countText(page);
  await sheet.getByRole("button", { name: /^Show / }).click(); await settle(page);
  report.phone.url = pathOf(page);
  report.phone.count = filtered;
  report.phone.chips = await page.getByRole("button", { name: /^Remove / }).filter({ visible: true }).count();
  report.phone.clearAll = await page.getByRole("button", { name: "Clear all", exact: true }).filter({ visible: true }).count();
  await shot(page, "phone-3-chips");

  check("phone: the address holds the filters", /cat=tops/.test(report.phone.url) && /color=black/.test(report.phone.url) && /max=200/.test(report.phone.url) && /brand=/.test(report.phone.url), report.phone.url);
  check("phone: one chip for the whole category", report.phone.chips <= 4, { chips: report.phone.chips });
  check("phone: the chip bar has Clear all", report.phone.clearAll > 0);

  await page.reload(); await settle(page);
  report.phone.reloadUrl = pathOf(page);
  report.phone.reloadCount = await countText(page);
  report.phone.reloadChips = await page.getByRole("button", { name: /^Remove / }).filter({ visible: true }).count();
  check("phone: reload keeps the list", report.phone.reloadUrl === report.phone.url && report.phone.reloadCount === filtered && report.phone.reloadChips === report.phone.chips,
    { url: report.phone.reloadUrl, count: report.phone.reloadCount, chips: report.phone.reloadChips });

  // A friend opens the link in a fresh browser.
  const friend = await newPage(browser, { width: 390, height: 844, mobile: true });
  await friend.page.goto(BASE + report.phone.url); await settle(friend.page);
  report.phone.friendCount = await countText(friend.page);
  check("phone: the shared link shows the same list", report.phone.friendCount === filtered, report.phone.friendCount);
  const robots = await friend.page.locator('meta[name="robots"]').getAttribute("content").catch(() => null);
  const canonical = await friend.page.locator('link[rel="canonical"]').getAttribute("href").catch(() => null);
  report.phone.robots = robots; report.phone.canonical = canonical;
  // As G2-47 left it: a page kept out of the index names no canonical (lib/seo.ts),
  // and its og:url is /browse.
  const ogUrl = await friend.page.locator('meta[property="og:url"]').getAttribute("content").catch(() => null);
  report.phone.ogUrl = ogUrl;
  check("phone: a filtered address is noindex, follow, pointing at /browse", robots === "noindex, follow" && (canonical === null || /\/browse$/.test(canonical)) && /\/browse$/.test(ogUrl ?? ""), { robots, canonical, ogUrl });
  await friend.ctx.close();

  // Clear all, then an empty search with only a word.
  const clear = page.getByRole("button", { name: "Clear all", exact: true }).filter({ visible: true });
  if (await clear.count()) { await clear.first().click(); await settle(page); }
  else await page.goto(BASE + "/browse");
  await settle(page);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.keyboard.type("zzqxv"); await settle(page); await page.waitForTimeout(800);
  report.phone.searchUrl = pathOf(page);
  // The empty state's own button, not the search field's ✕ (also "Clear search").
  report.phone.emptyButton = await page.locator("button:visible", { hasText: /^Clear (search|all filters)$/ }).first().innerText().catch(() => null);
  await shot(page, "phone-4-empty-search");
  check("phone: an empty search with only a word offers Clear search", report.phone.emptyButton === "Clear search", report.phone.emptyButton);
  check("phone: the search is in the address", /q=zzqxv/.test(report.phone.searchUrl), report.phone.searchUrl);
  await ctx.close();
}

// Review of 10.12: a campaign's own parameters stay, and a colour the list
// doesn't know (an old link) doesn't freeze the address.
async function foreignParams(browser) {
  const { ctx, page } = await newPage(browser, { width: 390, height: 844, mobile: true });
  await page.goto(BASE + "/browse?utm_source=news&gclid=abc&color=nosuch"); await settle(page);
  await page.getByRole("button", { name: /^Filter and sort/ }).click(); await page.waitForTimeout(500);
  await page.getByRole("dialog").getByRole("button", { name: /^Tops/ }).first().click(); await settle(page);
  const url = pathOf(page);
  report.phone.foreignUrl = url;
  check("foreign: utm and gclid survive a filter change", /utm_source=news/.test(url) && /gclid=abc/.test(url), url);
  check("foreign: an unknown colour is dropped and the address still updates", /cat=tops/.test(url) && !/color=/.test(url), url);
  await ctx.close();
}

async function guest(browser) {
  const { ctx, page } = await newPage(browser, { width: 390, height: 844, mobile: true }, [{ name: "stand-guest", value: "1" }]);
  await page.goto(BASE + "/browse"); await settle(page);
  await page.getByRole("button", { name: /^Filter and sort/ }).click(); await page.waitForTimeout(500);
  await page.getByRole("switch", { name: /Only my likes/ }).click(); await settle(page);
  report.phone.guestHint = await page.getByText("Sign in to see your likes").count();
  if (report.phone.guestHint) await page.getByRole("dialog").getByRole("link", { name: "Sign in to see your likes" }).scrollIntoViewIfNeeded();
  await shot(page, "phone-5-guest-likes");
  check("guest: Only my likes says Sign in to see your likes", report.phone.guestHint > 0);
  await ctx.close();
}

async function laptop(browser) {
  const { ctx, page } = await newPage(browser, { width: 1280, height: 800, mobile: false });
  await page.goto(BASE + "/browse"); await settle(page);
  await shot(page, "laptop-1-start");
  await page.getByRole("button", { name: /Filter & sort/ }).click(); await page.waitForTimeout(400);
  const drawer = page.locator("div.w-\\[280px\\]").first();
  await drawer.getByRole("button", { name: /^Category$/ }).click(); await page.waitForTimeout(300);
  const before = await countText(page);
  await drawer.getByRole("button", { name: /^Tops/ }).first().click(); await settle(page);
  const viewAll = drawer.getByRole("button", { name: /^View all$/ });
  if (await viewAll.count()) { await viewAll.click(); await settle(page); }
  await shot(page, "laptop-2-drawer-tops");
  await page.keyboard.press("Escape"); await settle(page);
  report.laptop.url = pathOf(page);
  report.laptop.chips = await page.getByRole("button", { name: /^Remove / }).filter({ visible: true }).count();
  report.laptop.countBefore = before;
  await shot(page, "laptop-3-chips");
  check("laptop: picking Tops is one chip and is in the address", report.laptop.chips === 1 && /cat=tops/.test(report.laptop.url), report.laptop);
  await page.reload(); await settle(page);
  report.laptop.reloadChips = await page.getByRole("button", { name: /^Remove / }).filter({ visible: true }).count();
  check("laptop: reload keeps Tops", report.laptop.reloadChips === report.laptop.chips, report.laptop.reloadChips);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium" });
  for (const [name, step] of [["phone", phone], ["foreign", foreignParams], ["guest", guest], ["laptop", laptop]]) {
    try { await step(browser); } catch (e) { check(`${name}: ran to the end`, false, String(e.message || e).split("\n")[0]); }
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, `report--${THEME}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.checks.every((c) => c.ok) ? 0 : 1);
})();
