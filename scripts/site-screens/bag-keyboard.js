// G2-137: the bag from the keyboard and for screen readers. Checks, on the stand
// from setup.sh:
//   - "Remove" in the bag (1280 drawer, phone sheet, /cart at 390 and 1280)
//     moves focus to the next piece's remove button, to the previous one after
//     the last piece, and to the bag's heading once the bag is empty — never
//     to <body>;
//   - adding a piece is spoken: a polite live region says "Added to bag: …"
//     (en and uk);
//   - /cart's headings skip no level, empty and full, en and uk, 390 and 1280.
// Kept apart from keyboard.js so parallel tasks don't edit one file.
// Run setup.sh first (it starts the site on :3200), then:
//   NODE_PATH=<work>/pw/node_modules node scripts/site-screens/bag-keyboard.js [--theme=light|dark]
// Exits 1 on any failed check.
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const BASE = process.env.SITE_SCREENS_URL || "http://localhost:3200";
const CHROMIUM = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const THEME = args.theme || "dark";

const IMG = "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=90";
const piece = (id, name, store) => ({
  id, name, brand: "Nike", imageUrl: IMG, price: 45, currency: "EUR",
  retailerUrl: `https://www.${store}.com/${id}`,
  retailers: [{ name: store, url: `https://www.${store}.com/${id}`, price: 45, currency: "EUR", isOfficial: false }],
});
// Two stores, so /cart's removal crosses a store group.
const BAG = [piece("p-001", "Tee", "solebox"), piece("p-002", "Hoodie", "solebox"), piece("p-003", "Cap", "zalando")];

const VIEWPORTS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  laptop: { viewport: { width: 1280, height: 800 } },
};

let failed = 0;
const ok = (cond, what, extra = "") => {
  console.log(`${cond ? "ok  " : "FAIL"}  ${what}${extra ? `  — ${extra}` : ""}`);
  if (!cond) failed++;
};

async function open(browser, vp, url, { bag = BAG, lang = "en" } = {}) {
  const ctx = await browser.newContext({ ...VIEWPORTS[vp], colorScheme: THEME });
  await ctx.addInitScript(([theme, bagItems, lang]) => {
    try {
      localStorage.setItem("goo-lang", lang);
      localStorage.setItem("goo-cookie-consent", "declined");
      localStorage.setItem("goo-theme", theme);
      localStorage.setItem("goo-onboarding-seen", "1");
      if (bagItems) localStorage.setItem("goo-cart", JSON.stringify(bagItems));
    } catch {}
  }, [THEME, bag, lang]);
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === "image"
    ? r.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#c9c3b8"/></svg>' })
    : r.fulfill({ status: 204, body: "" }));
  const page = await ctx.newPage();
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  return { ctx, page };
}

const focused = (page) => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return "body";
  return `${el.tagName.toLowerCase()}[${el.getAttribute("aria-label") || el.textContent.trim().slice(0, 40)}]`;
});

/**
 * Inside `scope`, presses Enter on the remove button of `order[0]` and so on —
 * each time from the keyboard, on whatever has focus — and checks where focus
 * lands. `expect[i]` is a regexp for the focused element after the i-th press.
 */
async function removeAll(page, name, scope, first, expect) {
  await page.locator(`${scope} button[aria-label="Remove ${first} from bag"]`).filter({ visible: true }).first().focus();
  for (let i = 0; i < expect.length; i++) {
    const before = await focused(page);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    const now = await focused(page);
    ok(expect[i].test(now), `${name}: after removing via ${before}, focus is on ${expect[i]}`, now);
  }
}

/** Visible headings in <main>, in order; a level may rise by one at most. */
const headingJumps = (page) => page.evaluate(() => {
  const hs = [...document.querySelectorAll("main h1, main h2, main h3, main h4, main h5, main h6")]
    .filter((h) => h.getClientRects().length > 0);
  const out = [];
  let prev = 0;
  for (const h of hs) {
    const lvl = Number(h.tagName[1]);
    if (lvl > prev + 1) out.push(`h${prev || "-"} → h${lvl} «${h.textContent.trim().slice(0, 30)}»`);
    prev = lvl;
  }
  return { list: hs.map((h) => h.tagName.toLowerCase()).join(" "), jumps: out };
});

(async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM });

  // Header bag: drawer (1280) and sheet (390). Rows are in bag order.
  for (const vp of ["laptop", "phone"]) {
    const { ctx, page } = await open(browser, vp, "/");
    await page.locator('header button[aria-label^="Open bag"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(500);
    const dialog = vp === "laptop" ? '[role="dialog"][aria-label="Bag"]' : 'section[aria-labelledby="bag-sheet-title"]';
    // Middle piece first: focus goes to the next one, then (last) back to the previous, then the heading.
    await removeAll(page, `${vp} bag`, dialog, "Hoodie", [
      /Remove Cap from bag/,
      /Remove Tee from bag/,
      vp === "laptop" ? /^div\[/ : /^h2\[Bag/,
    ]);
    ok(await page.evaluate((s) => document.querySelector(s)?.contains(document.activeElement), dialog),
      `${vp} bag: focus stays inside the open bag when it empties`);
    await ctx.close();
  }

  // /cart: phone plaques and desktop store groups. Cap is in the second store.
  for (const vp of ["laptop", "phone"]) {
    const { ctx, page } = await open(browser, vp, "/cart");
    await removeAll(page, `${vp} /cart`, "main", "Tee", [
      /Remove Hoodie from bag/,
      /Remove Cap from bag/,
      /^h1\[Your bag/,
    ]);
    await ctx.close();
  }

  // Adding is spoken (product page, en and uk).
  for (const [lang, add, said] of [["en", "Add to bag", /^Added to bag: /], ["uk", "Додати в кошик", /^Додано в кошик: /]]) {
    for (const vp of ["laptop", "phone"]) {
      const { ctx, page } = await open(browser, vp, "/product/p-001", { bag: null, lang });
      const btn = page.locator(`button:has-text("${add}"), button[aria-label="${add}"]`).filter({ visible: true }).first();
      await btn.click();
      await page.waitForTimeout(300);
      const text = await page.evaluate(() => [...document.querySelectorAll('[role="status"][aria-live="polite"]')]
        .map((el) => el.textContent.trim()).find((t) => t) || "");
      ok(said.test(text), `${vp} ${lang}: adding a piece is announced`, text || "(silent)");
      await ctx.close();
    }
  }

  // /cart headings, empty and full.
  for (const lang of ["en", "uk"]) {
    for (const vp of ["laptop", "phone"]) {
      for (const bag of [null, BAG]) {
        const { ctx, page } = await open(browser, vp, "/cart", { bag, lang });
        const { list, jumps } = await headingJumps(page);
        ok(jumps.length === 0, `/cart ${bag ? "full" : "empty"} (${vp}, ${lang}): no skipped heading level`, `${list}${jumps.length ? ` · ${jumps.join("; ")}` : ""}`);
        await ctx.close();
      }
    }
  }

  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
