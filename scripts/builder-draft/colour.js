/* eslint-disable @typescript-eslint/no-require-imports */
// G2-174: the builder keeps a piece's picked colour when another piece is
// added or removed. On 390 and 1280:
//   1. pick the top (Cos Linen Shirt, p-008) and its colour "Red";
//   2. add shoes → the address and the draft still have top_variant;
//   3. reload → the same colour (laptop: the slot's "Red" dot is pressed);
//   4. a bare /builder opens the same colour;
//   5. remove the shoes → the top's colour stays.
// The demo catalogue has no colour variants, so the check gives p-008 two in
// the /api/products/list answers: its own row ("Black") and p-008-red ("Red").
// The first page of the catalogue comes with the HTML, so the check picks the
// pieces through the "Tops" and "Shoes" chips, which ask the API.
// Runs on the site-screens stand (scripts/site-screens/setup.sh):
//   NODE_PATH=<stand>/pw/node_modules node scripts/builder-draft/colour.js <base>
const { chromium } = require("playwright-core");
const [, , BASE = "http://localhost:3200"] = process.argv;
const KEY = "goo-builder-draft";
const VPS = { phone: { width: 390, height: 844, mobile: true }, laptop: { width: 1280, height: 800, mobile: false } };
const SHOES = "Massimo Dutti Split-Toe Derby Shoes";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium" });
  let failed = 0;
  const check = (name, ok, detail) => {
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  — ${detail}`}`);
    if (!ok) failed++;
  };
  for (const [vp, V] of Object.entries(VPS)) {
    const ctx = await browser.newContext({ viewport: { width: V.width, height: V.height }, isMobile: V.mobile, hasTouch: V.mobile });
    await ctx.addInitScript(() => { try { localStorage.setItem("goo-cookie-consent", "declined"); } catch {} });
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === "image"
      ? r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="5"/>' })
      : r.fulfill({ status: 204, body: "" }));
    await ctx.route(/\/api\/products\/list/, async (r) => {
      const res = await r.fetch();
      const json = await res.json();
      for (const { product: p } of json.items ?? []) {
        if (p.id !== "p-008") continue;
        const swatch = (id, colorName, colorHex) => ({
          id, name: p.name, colorName, colorHex, priceMin: p.priceMin, priceMax: p.priceMax,
          imageUrl: p.imageUrl, images: p.images ?? [], sizes: [],
        });
        p.variants = [swatch("p-008", "Black", "#111111"), swatch("p-008-red", "Red", "#cc2222")];
      }
      await r.fulfill({ response: res, json });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    const settle = async () => { await page.waitForLoadState("networkidle"); await page.waitForTimeout(800); };
    const open = async (path) => { await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 180000 }); await page.waitForTimeout(800); };
    const visible = (sel) => page.locator(sel).filter({ visible: true }).first();
    const draft = async () => JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY)) ?? "null");
    const query = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
    const say = (s) => `${vp}: ${s}`;
    const redKept = async (what, shoes) => {
      const q = await query();
      check(say(`${what}: address keeps top_variant`), q.top === "p-008" && q.top_variant === "p-008-red" && ("shoes" in q) === shoes, JSON.stringify(q));
      const d = await draft();
      check(say(`${what}: draft keeps top_variant`), d?.top === "p-008" && d?.top_variant === "p-008-red" && ("shoes" in (d ?? {})) === shoes, JSON.stringify(d));
      if (!V.mobile) {
        const pressed = await page.locator('button[title="Red"][aria-pressed="true"]').filter({ visible: true }).count();
        check(say(`${what}: the slot shows Red`), pressed === 1, `pressed Red dots: ${pressed}`);
      }
    };

    // A clean device: no draft.
    await open("/builder");
    await page.evaluate((k) => localStorage.removeItem(k), KEY);
    await open("/builder");

    const chip = async (name) => {
      await page.getByRole("button", { name, exact: true }).filter({ visible: true }).first().click();
      await settle();
    };

    // 1. The top and its colour.
    await chip("Tops");
    await visible('button[aria-label="Add Cos Linen Shirt"]').click({ force: true }); // laptop: the card under it takes the click
    await settle();
    if (V.mobile) {
      // The colour sheet opens for a piece with colours.
      await page.locator('section[role="dialog"] button:has-text("Red")').click();
      await page.locator('section[role="dialog"] button[aria-label]').last().click(); // close
    } else {
      await visible('button[title="Red"]').click();
    }
    await settle();
    let q = await query();
    check(say("picking Red puts it in the address"), q.top_variant === "p-008-red", JSON.stringify(q));

    // 2. Add the shoes.
    await chip("Shoes");
    await visible(`button[aria-label="Add ${SHOES}"]`).click({ force: true });
    await settle();
    if (V.mobile && await page.locator('section[role="dialog"]').count()) {
      await page.locator('section[role="dialog"] button[aria-label]').last().click();
      await settle();
    }
    await redKept("after adding shoes", true);

    // 3. Reload.
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    await redKept("after reload", true);

    // 4. A bare /builder (from the draft).
    await open("/builder");
    await page.waitForTimeout(800);
    await redKept("bare /builder", true);

    // 5. Remove the shoes.
    await visible(`button[aria-label="Remove ${V.mobile ? SHOES.replace(/^Massimo Dutti /, "") : "Shoes"}"]`).click();
    await settle();
    await redKept("after removing shoes", false);

    check(say("no page errors"), errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
