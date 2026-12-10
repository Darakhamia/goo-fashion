// G2-101: keyboard and screen readers. Checks, on the stand from setup.sh:
//   - the first Tab lands on "Skip to content", and it moves focus to <main>;
//   - the bag (phone sheet and 1280 drawer) takes focus, keeps Tab inside,
//     closes on Escape and gives focus back to the button that opened it;
//   - the same return for the phone menu and the catalogue filters (phone, 1280)
//     and the builder's filter column;
//   - the builder's filter close button has a name, its cards nest no buttons;
//   - the phone product gallery takes focus and turns with the arrow keys;
//   - axe on /builder, a product and the open bag: no critical or serious
//     finding except colour contrast (that one is G2-100).
// Run setup.sh first (it starts the site on :3200), then:
//   NODE_PATH=<work>/pw/node_modules node scripts/site-screens/keyboard.js [--theme=light|dark]
// Exits 1 on any failed check.
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const BASE = process.env.SITE_SCREENS_URL || "http://localhost:3200";
const CHROMIUM = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const THEME = args.theme || "dark";
const AXE = require.resolve("axe-core/axe.min.js");

const IMG = "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=90";
const BAG = [
  { id: "p-001", name: "Tee", brand: "Nike", color: "Black", imageUrl: IMG, price: 45, currency: "EUR",
    retailerUrl: "https://www.solebox.com/tee", retailers: [{ name: "Solebox", url: "https://www.solebox.com/tee", price: 45, currency: "EUR", isOfficial: false }] },
];

const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 800 } },
};

let failed = 0;
const ok = (cond, what, extra = "") => {
  console.log(`${cond ? "ok  " : "FAIL"}  ${what}${extra ? `  — ${extra}` : ""}`);
  if (!cond) failed++;
};

async function open(browser, vp, url, { bag = false } = {}) {
  const ctx = await browser.newContext({ ...VIEWPORTS[vp], colorScheme: THEME });
  await ctx.addInitScript(([theme, bagItems]) => {
    try {
      localStorage.setItem("goo-cookie-consent", "declined");
      localStorage.setItem("goo-theme", theme);
      localStorage.setItem("goo-onboarding-seen", "1");
      if (bagItems) localStorage.setItem("goo-cart", JSON.stringify(bagItems));
    } catch {}
  }, [THEME, bag ? BAG : null]);
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === "image"
    ? r.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#c9c3b8"/></svg>' })
    : r.fulfill({ status: 204, body: "" }));
  const page = await ctx.newPage();
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  return { ctx, page };
}

/** A short description of the focused element. */
const focused = (page) => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return "body";
  return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}[${el.getAttribute("aria-label") || el.textContent.trim().slice(0, 30)}]`;
});
const focusInside = (page, sel) => page.evaluate((s) => {
  const roots = [...document.querySelectorAll(s)].filter((el) => el.getClientRects().length > 0);
  return roots.some((r) => r.contains(document.activeElement));
}, sel);

/** Focus `opener`, press Enter, check focus goes into `panel`, Tab stays, Escape returns. */
async function panelRoundTrip(page, name, opener, panel, { trap = true, tabs = 25 } = {}) {
  const btn = page.locator(opener).filter({ visible: true }).first();
  await btn.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(450);
  ok(await focusInside(page, panel), `${name}: focus goes inside on open`, await focused(page));
  if (trap) {
    let escaped = false;
    for (let i = 0; i < tabs; i++) {
      await page.keyboard.press("Tab");
      if (!(await focusInside(page, panel))) { escaped = true; break; }
    }
    ok(!escaped, `${name}: Tab stays inside (${tabs} presses)`, escaped ? await focused(page) : "");
    await page.keyboard.press("Shift+Tab");
    ok(await focusInside(page, panel), `${name}: Shift+Tab stays inside`);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1000);
  const visible = await page.evaluate((s) => [...document.querySelectorAll(s)].some((el) => el.getBoundingClientRect().width > 1 && !String(el.className).includes("is-closing")), panel);
  ok(!visible, `${name}: Escape closes it`);
  const back = await btn.evaluate((el) => el === document.activeElement);
  ok(back, `${name}: focus returns to the opener`, await focused(page));
}

async function axe(page, name) {
  await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, { resultTypes: ["violations"] });
    return r.violations
      .filter((v) => (v.impact === "critical" || v.impact === "serious") && v.id !== "color-contrast")
      .map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  });
  ok(res.length === 0, `axe ${name}: 0 critical/serious besides contrast`, res.join("; "));
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM });

  // Skip link — laptop and phone.
  for (const vp of ["laptop", "phone"]) {
    const { ctx, page } = await open(browser, vp, "/");
    await page.keyboard.press("Tab");
    const first = await focused(page);
    ok(/Skip to content/.test(first), `${vp}: first Tab is "Skip to content"`, first);
    const shown = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return r.width > 20 && r.height > 20; });
    ok(shown, `${vp}: skip link is visible while focused`);
    await page.keyboard.press("Enter");
    ok((await focused(page)).startsWith("main#main-content"), `${vp}: skip link moves focus to <main>`, await focused(page));
    await ctx.close();
  }

  // The bag.
  {
    const { ctx, page } = await open(browser, "laptop", "/", { bag: true });
    await panelRoundTrip(page, "laptop bag", 'header button[aria-label="Open bag"]', '[role="dialog"][aria-label="Bag"]');
    await page.locator('header button[aria-label="Open bag"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(450);
    await axe(page, "open bag (laptop)");
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, "phone", "/", { bag: true });
    await panelRoundTrip(page, "phone bag", 'header button[aria-label="Open bag"]', 'section[aria-labelledby="bag-sheet-title"]');
    await panelRoundTrip(page, "phone menu", 'header button[aria-controls="site-menu"]', "#site-menu", { trap: false });
    await page.locator('header button[aria-label="Open bag"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(450);
    await axe(page, "open bag (phone)");
    await ctx.close();
  }

  // Catalogue filters.
  {
    const { ctx, page } = await open(browser, "phone", "/browse");
    await panelRoundTrip(page, "phone browse filters", 'button[aria-label^="Filter and sort"]', 'section[aria-labelledby="browse-sheet-title"]');
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, "laptop", "/browse");
    await panelRoundTrip(page, "laptop browse filters", 'button[aria-expanded]:has-text("Filter & sort")', '[role="dialog"][aria-label="Filter & sort"]');
    await ctx.close();
  }

  // The builder.
  {
    const { ctx, page } = await open(browser, "laptop", "/builder");
    await page.waitForSelector('button[aria-label^="Add "]', { timeout: 15000 }).catch(() => {});
    const nested = await page.evaluate(() =>
      [...document.querySelectorAll('[role="button"], button')].filter((el) => el.querySelector("button, a[href], [role='button'], [tabindex]:not([tabindex='-1'])")).length);
    ok(nested === 0, "laptop builder: no button holds another control", `${nested}`);
    const named = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.getClientRects().length && !b.getAttribute("aria-label") && !b.textContent.trim() && !b.title).length);
    ok(named === 0, "laptop builder: every visible button has a name", `${named} without`);
    const cards = await page.locator('button[aria-label^="Add "]').count();
    ok(cards > 0, "laptop builder: cards are buttons with names", `${cards}`);
    // A card from the keyboard adds the piece.
    const card = page.locator('button[aria-label^="Add "]').first();
    const label = await card.getAttribute("aria-label");
    await card.focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    const pressed = await page.locator(`button[aria-label="${label.replace(/^Add /, "")}, in your look"]`).count();
    ok(pressed > 0, "laptop builder: Enter on a card adds it to the look");
    // A mouse click on a card still adds it: the card's button lets clicks through.
    const second = page.locator('button[aria-label^="Add "]').nth(1);
    const label2 = await second.getAttribute("aria-label");
    const box = await second.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
    await page.waitForTimeout(300);
    ok(await page.locator(`button[aria-label="${label2.replace(/^Add /, "")}, in your look"]`).count() > 0, "laptop builder: a click on a card adds it");
    await panelRoundTrip(page, "laptop builder filter column", 'button[aria-controls="builder-filters-panel"]', "#builder-filters-panel", { trap: false });
    await axe(page, "/builder (laptop)");
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, "phone", "/builder");
    await page.waitForSelector('button[aria-label^="Add "]', { timeout: 15000 }).catch(() => {});
    await panelRoundTrip(page, "phone builder filters", 'button[aria-label^="Filters"]', 'section[aria-labelledby="builder-filters-title"]');
    await axe(page, "/builder (phone)");
    await ctx.close();
  }

  // The product gallery on a phone.
  {
    const { ctx, page } = await open(browser, "phone", "/product/p-001");
    const strip = page.locator('[aria-roledescription="carousel"]');
    const n = await strip.count();
    ok(n === 1, "phone product: gallery is one focusable region");
    if (n) {
      await strip.focus();
      ok(await strip.evaluate((el) => el === document.activeElement), "phone product: gallery takes focus");
      const before = await strip.evaluate((el) => el.scrollLeft);
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(700);
      const after = await strip.evaluate((el) => el.scrollLeft);
      const many = await strip.evaluate((el) => el.children.length > 1);
      ok(!many || after > before, "phone product: ArrowRight turns the photo", `${before} → ${after}`);
    }
    await axe(page, "product (phone)");
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, "laptop", "/product/p-001");
    await axe(page, "product (laptop)");
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
