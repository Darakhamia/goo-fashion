/* eslint-disable @typescript-eslint/no-require-imports */
// G2-89: the builder's "Shop $…" on a phone. Adds three pieces, presses Shop,
// checks the bag got them and that the button covers no slot and sits above
// the tab bar; shoots 390 and 1280, light and dark.
//   NODE_PATH=<stand>/pw/node_modules node scripts/builder-shop/check.js <base> <out> [tag]
const { chromium } = require("playwright-core");
const [, , BASE = "http://localhost:3200", OUT = "shots", TAG = "after"] = process.argv;
const fs = require("fs");
fs.mkdirSync(OUT, { recursive: true });
const VPS = { phone: { width: 390, height: 844, mobile: true }, small: { width: 375, height: 553, mobile: true }, laptop: { width: 1280, height: 800, mobile: false } };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium" });
  let failed = 0;
  for (const theme of ["light", "dark"]) for (const [vp, V] of Object.entries(VPS)) {
    const ctx = await browser.newContext({ viewport: { width: V.width, height: V.height }, deviceScaleFactor: 2, isMobile: V.mobile, hasTouch: V.mobile });
    await ctx.addInitScript((t) => { try { localStorage.setItem("goo-cookie-consent", "declined"); localStorage.setItem("goo-theme", t); } catch {}
      // The Next dev badge is not part of the page.
      document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.appendChild(st); });
    }, theme);
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === "image"
      ? r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#c9b8a6"/></svg>' })
      : r.fulfill({ status: 204, body: "" }));
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(BASE + "/builder", { waitUntil: "networkidle", timeout: 180000 });
    await page.waitForTimeout(1200);
    const tag = `${TAG}--${theme}-${vp}`;
    if (V.mobile) {
      // A top, a bottom and shoes: one chip each, the first card.
      for (const chip of ["Tops", "Bottoms", "Shoes"]) {
        const c = page.locator("div.md\\:hidden button", { hasText: new RegExp(`^${chip}$`) }).first();
        if (await c.count()) { await c.click(); await page.waitForTimeout(700); }
        await page.locator('div.md\\:hidden [role="button"][aria-label^="Add "]').first().click();
        await page.waitForTimeout(500);
      }
    } else {
      // Cards in order until three slots are filled.
      const cards = page.locator('div.hidden.md\\:flex [role="button"][tabindex="0"]').filter({ visible: true });
      for (let i = 0; i < 24 && (await page.locator('[aria-label^="Remove "]').filter({ visible: true }).count()) < 3; i++) {
        await cards.nth(i).click(); await page.waitForTimeout(350);
      }
    }
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/${tag}.png` });
    if (V.mobile) {
      const shop = page.getByRole("button", { name: /^Shop \S+/ }).filter({ visible: true });
      const n = await shop.count();
      if (!n) { console.log(`${tag}: no Shop button on the phone`); if (TAG === "after") failed++; await ctx.close(); continue; }
      const geo = await page.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find((x) => /^Shop /.test(x.textContent) && x.offsetParent);
        const nav = [...document.querySelectorAll("nav")].find((n) => n.offsetParent && n.getBoundingClientRect().top > innerHeight / 2);
        const canvas = document.querySelector("div.md\\:hidden .rounded-3xl");
        b.scrollIntoView({ block: "nearest" });
        const r = b.getBoundingClientRect();
        const filters = [...document.querySelectorAll("button[aria-label^='Filters']")].find((x) => x.offsetParent);
        return { btnTop: r.top, btnBottom: r.bottom, btnH: r.height, navTop: nav ? nav.getBoundingClientRect().top : null, canvasBottom: canvas.getBoundingClientRect().bottom, rowTop: filters.getBoundingClientRect().top };
      });
      const label = (await shop.first().textContent()).trim();
      await shop.first().click();
      await page.waitForTimeout(600);
      const bag = await page.evaluate(() => JSON.parse(localStorage.getItem("goo-cart") || "[]").length);
      const view = await page.getByRole("link", { name: /View bag/ }).count();
      await page.screenshot({ path: `${OUT}/${tag}-added.png` });
      const ok = geo.btnBottom <= geo.navTop && geo.btnTop >= geo.canvasBottom && geo.rowTop >= geo.canvasBottom && geo.btnH >= 44 && bag === 3 && view === 1;
      if (!ok) failed++;
      console.log(`${tag}: "${label}" → bag ${bag} pieces, View bag ${view}; button ${geo.btnTop}–${geo.btnBottom}, canvas ends ${geo.canvasBottom}, catalog starts ${geo.rowTop}, tab bar at ${geo.navTop}, errors ${errors.length} — ${ok ? "OK" : "FAIL"}`);
    } else {
      const shop = page.getByRole("button", { name: /^Shop / }).filter({ visible: true });
      const label = (await shop.first().textContent()).trim();
      await shop.first().click();
      await page.waitForTimeout(400);
      const bag = await page.evaluate(() => JSON.parse(localStorage.getItem("goo-cart") || "[]").length);
      console.log(`${tag}: "${label}" → bag ${bag} pieces, errors ${errors.length}`);
    }
    await ctx.close();
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
