/* eslint-disable @typescript-eslint/no-require-imports */
// G2-172: the builder remembers the last look on this device. On 390 and 1280:
//   1. a look by address is kept as the draft (ids only);
//   2. /browse → the "Builder" link (bare /builder) opens the same look, and the
//      address gets its ids back;
//   3. an address with pieces wins over the draft and becomes the draft;
//   4. a piece that is gone is skipped without an error;
//   5. "Clear" removes the draft, and a bare /builder then opens empty;
//   6. a broken draft is ignored.
// Runs on the site-screens stand (demo catalogue, ids p-001…p-024).
//   NODE_PATH=<stand>/pw/node_modules node scripts/builder-draft/check.js <base>
const { chromium } = require("playwright-core");
const [, , BASE = "http://localhost:3200"] = process.argv;
const KEY = "goo-builder-draft";
const VPS = { phone: { width: 390, height: 844, mobile: true }, laptop: { width: 1280, height: 800, mobile: false } };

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
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    const open = async (path) => {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 180000 });
      await page.waitForTimeout(800);
    };
    /** The look as the page shows it: "N pieces" in the look column (laptop) or on the canvas (phone). */
    const pieces = () => page.evaluate(() => {
      const m = [...document.body.innerText.matchAll(/(?<!Show )\b(\d+) pieces?\b/g)].map((x) => +x[1]);
      return m.length ? Math.max(...m) : 0;
    });
    const draft = () => page.evaluate((k) => localStorage.getItem(k), KEY);
    const query = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
    const say = (s) => `${vp}: ${s}`;

    // 1. A look by address.
    await open("/builder?top=p-008&bottom=p-002&shoes=p-004");
    check(say("address look shows 3 pieces"), (await pieces()) === 3, `shows ${await pieces()}`);
    const d1 = JSON.parse((await draft()) ?? "null");
    check(say("the draft holds the three ids only"),
      JSON.stringify(d1) === JSON.stringify({ top: "p-008", bottom: "p-002", shoes: "p-004" }), JSON.stringify(d1));

    // 2. Away to the catalogue and back through the "Builder" link.
    await open("/browse");
    const link = page.locator('a[href="/builder"]').filter({ visible: true }).first();
    check(say("a visible link to /builder on /browse"), (await link.count()) === 1, "none");
    await link.click();
    await page.waitForURL(/\/builder/, { timeout: 60000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    check(say("bare /builder opens the same 3 pieces"), (await pieces()) === 3, `shows ${await pieces()}`);
    const q2 = await query();
    check(say("the address gets the ids back"), q2.top === "p-008" && q2.bottom === "p-002" && q2.shoes === "p-004", JSON.stringify(q2));

    // 3. An address with pieces wins over the draft.
    await open("/builder?top=p-016");
    check(say("address wins: 1 piece"), (await pieces()) === 1, `shows ${await pieces()}`);
    check(say("…and becomes the draft"), (await draft()) === JSON.stringify({ top: "p-016" }), await draft());

    // 4. A piece that is gone.
    await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ top: "p-020", bottom: "gone-404", shoes_variant: "x" })), KEY);
    const before = errors.length;
    await open("/builder");
    check(say("a gone piece is skipped: 1 piece"), (await pieces()) === 1, `shows ${await pieces()}`);
    const q4 = await query();
    check(say("…the address names only the piece that is there"), q4.top === "p-020" && !("bottom" in q4) && !("shoes_variant" in q4), JSON.stringify(q4));
    check(say("…and the draft too"), (await draft()) === JSON.stringify({ top: "p-020" }), await draft());
    check(say("…without a page error"), errors.length === before, errors.slice(before).join(" | "));

    // 5. "Clear" removes the draft.
    const clear = page.locator('button:has-text("Clear look"), button[aria-label="Clear all"]').filter({ visible: true }).first();
    await clear.click();
    await page.waitForTimeout(500);
    check(say("clear removes the draft"), (await draft()) === null, await draft());
    await open("/builder");
    check(say("after clear, bare /builder is empty"), (await pieces()) === 0, `shows ${await pieces()}`);

    // 6. A broken draft.
    await page.evaluate((k) => localStorage.setItem(k, "{not json"), KEY);
    await open("/builder");
    check(say("a broken draft opens an empty builder"), (await pieces()) === 0, `shows ${await pieces()}`);

    check(say("no page errors"), errors.length === 0, errors.join(" | "));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
