// G2-139: the catalogue and the builder to screen readers, and a failed load
// where the visitor looks. Checks, on the stand from setup.sh:
//   - /browse filter headings (laptop panel) say open or closed (aria-expanded),
//     and every choice under them says on or off (aria-pressed);
//   - /browse has one <main>, and its headings go h1 → h2 → h3 (cards are h3);
//   - no designer button without a name;
//   - the builder's section chips (laptop) and colour dots say on or off, and
//     the dots have a name;
//   - "Remove" in the builder (laptop and phone) leaves focus on the page, not
//     on <body>;
//   - axe on /browse and /builder, laptop and phone, en and uk, for the rules
//     these touch: 0 findings;
//   - a new sort that fails to load (laptop and phone): "Couldn't load these
//     pieces" is over the grid, on screen and announced (role="alert"); with
//     the network fine, no such line.
// Run setup.sh first (it starts the site on :3200), then:
//   NODE_PATH=<work>/pw/node_modules node scripts/site-screens/a11y-states.js
// Exits 1 on any failed check.
const { chromium } = require("playwright-core");

const BASE = process.env.SITE_SCREENS_URL || "http://localhost:3200";
const CHROMIUM = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const AXE = require.resolve("axe-core/axe.min.js");

const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 800 } },
};
const AXE_RULES = [
  "aria-allowed-attr", "aria-valid-attr-value", "button-name", "heading-order", "empty-heading",
  "landmark-no-duplicate-main", "landmark-main-is-top-level", "landmark-one-main", "label",
  "nested-interactive", "image-alt",
];
const FAILED_TEXT = { en: "Couldn't load these pieces", uk: "Не вдалося завантажити ці речі" };

let failed = 0;
const ok = (cond, what, extra = "") => {
  console.log(`${cond ? "ok  " : "FAIL"}  ${what}${extra ? `  — ${extra}` : ""}`);
  if (!cond) failed++;
};

async function open(browser, vp, url, lang = "en") {
  const ctx = await browser.newContext({ ...VIEWPORTS[vp], colorScheme: "dark" });
  await ctx.addInitScript((lang) => {
    try {
      localStorage.setItem("goo-lang", lang);
      localStorage.setItem("goo-cookie-consent", "declined");
      localStorage.setItem("goo-onboarding-seen", "1");
    } catch {}
  }, lang);
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === "image"
    ? r.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#c9c3b8"/></svg>' })
    : r.fulfill({ status: 204, body: "" }));
  const page = await ctx.newPage();
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  return { ctx, page };
}

async function axe(page, name) {
  if (!(await page.evaluate(() => typeof window.axe !== "undefined"))) await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(async (rules) => {
    const r = await axe.run(document, { runOnly: { type: "rule", values: rules }, resultTypes: ["violations"] });
    return r.violations.map((v) => `${v.id} ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  }, AXE_RULES);
  ok(res.length === 0, `axe ${name}: 0 findings (${AXE_RULES.length} rules)`, res.join("; "));
}

const focusedIsBody = (page) => page.evaluate(() => !document.activeElement || document.activeElement === document.body);

/** Section headings in the laptop filter panel: buttons with a chevron and no name of their own. */
const headingsWithoutState = (page, root) => page.evaluate((root) => {
  const panel = document.querySelector(root);
  if (!panel) return ["panel not found"];
  return [...panel.querySelectorAll("button")]
    .filter((b) => b.querySelector(":scope > svg:last-child path[d^='M1.5 3']") && b.querySelector("p"))
    .filter((b) => !b.hasAttribute("aria-expanded") && !b.hasAttribute("aria-pressed"))
    .map((b) => b.textContent.trim().slice(0, 30));
}, root);

/** Choice rows (a round tick or a check): buttons in open sections without aria-pressed. */
const choicesWithoutState = (page, root) => page.evaluate((root) => {
  const panel = document.querySelector(root);
  return [...panel.querySelectorAll("button")]
    .filter((b) => b.getClientRects().length && !b.hasAttribute("aria-expanded") && !b.hasAttribute("aria-pressed"))
    .filter((b) => !b.getAttribute("aria-label")?.match(/^(Close|Закрити)/))
    .filter((b) => b.closest(".rounded-xl") || /rounded-full/.test(b.className))
    .map((b) => (b.getAttribute("aria-label") || b.textContent.trim()).slice(0, 30));
}, root);

async function browseStructure(browser, vp, lang) {
  const { ctx, page } = await open(browser, vp, "/browse", lang);
  const mains = await page.locator("main").count();
  ok(mains === 1, `${vp} ${lang} /browse: one <main>`, `${mains}`);
  const levels = await page.evaluate(() => [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
    .filter((h) => h.closest("[aria-hidden='true']") === null).map((h) => Number(h.tagName[1])));
  const jump = levels.findIndex((l, i) => i > 0 && l > levels[i - 1] + 1);
  ok(jump === -1, `${vp} ${lang} /browse: headings do not skip a level`, levels.slice(0, 6).join(","));
  if (vp === "laptop") {
    await page.locator("[data-filters-button][aria-expanded]").filter({ visible: true }).first().click();
    await page.waitForTimeout(500);
    const root = '[role="dialog"][aria-modal="true"]';
    ok((await headingsWithoutState(page, root)).length === 0, `${lang} /browse panel: every section heading has aria-expanded`, (await headingsWithoutState(page, root)).join(", "));
    // Open every section, then look at the choices.
    for (const b of await page.locator(`${root} button[aria-expanded="false"]`).all()) await b.click().catch(() => {});
    await page.waitForTimeout(400);
    const bare = await choicesWithoutState(page, root);
    ok(bare.length === 0, `${lang} /browse panel: every choice has aria-pressed`, bare.join(", "));
    const emptyBrand = await page.evaluate((root) => [...document.querySelectorAll(`${root} button`)]
      .filter((b) => b.getClientRects().length && !b.textContent.trim() && !b.getAttribute("aria-label")).length, root);
    ok(emptyBrand === 0, `${lang} /browse panel: no button without a name`, `${emptyBrand}`);
    await axe(page, `/browse filters open (laptop, ${lang})`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
  }
  await axe(page, `/browse (${vp}, ${lang})`);
  await ctx.close();
}

async function browseFailure(browser, vp) {
  const { ctx, page } = await open(browser, vp, "/browse");
  const alertText = FAILED_TEXT.en;
  ok(await page.getByText(alertText).count() === 0, `${vp} /browse: no load error while the network is fine`);
  // Scroll into the grid first, as a visitor who changes the sort further down.
  await page.mouse.wheel(0, 1200);
  await page.waitForTimeout(400);
  await ctx.route("**/api/products/list**", (r) => r.abort());
  if (vp === "laptop") {
    await page.locator("[data-filters-button][aria-expanded]").filter({ visible: true }).first().click();
    await page.waitForTimeout(500);
    const dialog = page.locator('[role="dialog"][aria-modal="true"]');
    await dialog.locator("button[aria-expanded]").first().click(); // Sort by
    await page.waitForTimeout(200);
    await dialog.locator('button[aria-pressed="false"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(800);
    await page.keyboard.press("Escape");
  } else {
    await page.locator('button[aria-label^="Filter and sort"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(500);
    const sheet = page.locator('section[aria-labelledby="browse-sheet-title"]');
    await sheet.locator('section button[aria-pressed="false"]').first().click();
    await page.waitForTimeout(800);
    await page.keyboard.press("Escape");
  }
  await page.waitForTimeout(900);
  const alert = page.locator('[role="alert"]', { hasText: alertText });
  ok(await alert.count() === 1, `${vp} /browse failed sort: the error is shown once`, `${await alert.count()}`);
  if (await alert.count()) {
    const where = await alert.evaluate((el, text) => {
      const r = el.getBoundingClientRect();
      const card = document.querySelector("main a[href^='/product/'], main a[href^='/outfit/']");
      const c = card ? card.getBoundingClientRect() : null;
      return { top: r.top, bottom: r.bottom, h: window.innerHeight, before: c ? r.bottom <= c.top + 1 : null, text };
    }, alertText);
    ok(where.before === true, `${vp} /browse failed sort: the error is over the old cards`);
    ok(where.top >= 0 && where.bottom <= where.h, `${vp} /browse failed sort: the error is on screen`, `${Math.round(where.top)}–${Math.round(where.bottom)} of ${where.h}`);
  }
  await ctx.close();
}

async function builder(browser, vp, lang) {
  const { ctx, page } = await open(browser, vp, "/builder", lang);
  await page.waitForSelector('button[aria-pressed]', { timeout: 15000 }).catch(() => {});
  if (vp === "laptop") {
    const chips = await page.evaluate(() => [...document.querySelectorAll("button")]
      .filter((b) => b.getClientRects().length && /rounded-full text-\[11px\]/.test(b.className) && !b.hasAttribute("aria-pressed") && !b.hasAttribute("aria-expanded"))
      .map((b) => b.textContent.trim()));
    ok(chips.length === 0, `${lang} laptop builder: section chips and sort say on or off`, chips.join(", "));
  }
  // Put two pieces in the look from the keyboard: a card's own button is
  // named, says on/off, and sits next to the card's photo.
  for (let i = 0; i < 2; i++) {
    const marked = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button[aria-pressed="false"][aria-label]:not([title])')]
        .find((el) => el.getClientRects().length && el.parentElement && el.parentElement.querySelector("img"));
      if (b) b.setAttribute("data-check-card", "");
      return Boolean(b);
    });
    if (!marked) break;
    const card = page.locator("[data-check-card]").first();
    await card.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelectorAll("[data-check-card]").forEach((el) => el.removeAttribute("data-check-card")));
  }
  if (vp === "laptop") {
    // The filter column's colours too: open it and every section in it.
    await page.locator('button[aria-controls="builder-filters-panel"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(500);
    const closed = page.locator('#builder-filters-panel button[aria-expanded="false"]');
    while (await closed.count()) { await closed.first().click(); await page.waitForTimeout(150); }
    const bare = await choicesWithoutState(page, "#builder-filters-panel");
    ok(bare.length === 0, `${lang} laptop builder filters: every choice has aria-pressed`, bare.join(", "));
    ok((await headingsWithoutState(page, "#builder-filters-panel")).length === 0, `${lang} laptop builder filters: every section heading has aria-expanded`);
  }
  const dots = await page.evaluate(() => [...document.querySelectorAll("button[title]")]
    .filter((b) => b.getClientRects().length && /rounded-full/.test(b.className) && !b.textContent.trim())
    .map((b) => ({ name: b.getAttribute("aria-label"), pressed: b.getAttribute("aria-pressed") })));
  const bareDots = dots.filter((d) => !d.name || d.pressed === null);
  if (vp === "laptop") ok(dots.length > 0, `${lang} laptop builder: colour dots found`, `${dots.length}`);
  ok(bareDots.length === 0, `${vp} ${lang} builder: ${dots.length} colour dots have a name and on/off`, JSON.stringify(bareDots.slice(0, 3)));
  const remove = page.locator("[data-remove-slot]").filter({ visible: true }).first();
  ok(await remove.count() === 1, `${vp} ${lang} builder: a piece is in the look`);
  if (await remove.count()) {
    await remove.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    const desc = await page.evaluate(() => { const el = document.activeElement; return el ? `${el.tagName.toLowerCase()} ${el.getAttribute("data-empty-slot") ?? el.getAttribute("data-remove-slot") ?? (el.hasAttribute("data-empty-look") ? "empty-look" : "")}` : ""; });
    ok(!(await focusedIsBody(page)), `${vp} ${lang} builder: focus stays on the page after Remove`, desc);
  }
  await axe(page, `/builder (${vp}, ${lang})`);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM });
  for (const lang of ["en", "uk"]) {
    for (const vp of ["laptop", "phone"]) {
      await browseStructure(browser, vp, lang);
      await builder(browser, vp, lang);
    }
  }
  for (const vp of ["laptop", "phone"]) await browseFailure(browser, vp);
  await browser.close();
  console.log(failed ? `\n${failed} failed` : "\nall passed");
  process.exit(failed ? 1 : 0);
})();
