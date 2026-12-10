// Each action on the site → exactly one analytics event with the right fields (G2-92).
// Runs on the public-site stand (scripts/site-screens: Clerk stubbed as a signed-in
// Pro user, the demo catalogue, outside hosts stubbed):
//
//   bash scripts/site-screens/setup.sh
//   NODE_PATH=/tmp/goo-site-screens/pw/node_modules node scripts/site-screens/analytics-events.js
//
// Every POST to /api/analytics/event is caught in the browser and answered here, so
// nothing is written anywhere. Each step clears the list, does one thing the way a
// visitor would and compares what was sent with what it expects: the names in order,
// and the fields each one must carry. Exits 1 if any step failed.
const { chromium } = require("playwright-core");

const BASE = process.env.SITE_SCREENS_URL || "http://localhost:3200";
const CHROMIUM = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const SETTLE_MS = 1200;

let failed = 0;
const report = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

async function newPage(browser, { clock, phone = false } = {}) {
  const context = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 800 } });
  const sent = [];
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(BASE).origin) return route.fallback();
    return route.fulfill({ status: 204, body: "" }); // stores, fonts, Cloudflare trace
  });
  await context.route("**/api/analytics/event", (route) => {
    try { sent.push(JSON.parse(route.request().postData() || "{}")); } catch { sent.push({ unreadable: true }); }
    return route.fulfill({ json: { ok: true } });
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("goo-cookie-consent", "declined");
      localStorage.setItem("goo-theme", "dark");
    } catch {}
  });
  const page = await context.newPage();
  // A store link opens a new tab: close it, the step only needs the click.
  context.on("page", (p) => { if (p !== page) p.close().catch(() => {}); });
  if (clock) await page.clock.install({ time: clock });
  return { context, page, sent };
}

/** One step: clears the list, acts, waits for the beacons, compares. */
async function step(name, env, act, expected) {
  env.sent.length = 0;
  try {
    await act(env.page);
    await env.page.waitForTimeout(SETTLE_MS);
  } catch (e) {
    report(name, false, `action failed: ${e.message.split("\n")[0]}`);
    return;
  }
  const got = env.sent.map((e) => e.event);
  const want = expected.map((e) => e.event);
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    report(name, false, `sent [${got.join(", ")}], expected [${want.join(", ")}]`);
    return;
  }
  for (let i = 0; i < expected.length; i++) {
    const e = env.sent[i];
    const { event, ...fields } = expected[i];
    if (typeof e.session_id !== "string" || !e.session_id) return report(name, false, `${event}: no session_id`);
    if (typeof e.path !== "string" || !e.path.startsWith("/")) return report(name, false, `${event}: no path`);
    for (const [k, v] of Object.entries(fields)) {
      const actual = k === "target_id" ? e.target_id : e.props?.[k];
      const ok = typeof v === "function" ? v(actual) : JSON.stringify(actual) === JSON.stringify(v);
      if (!ok) return report(name, false, `${event}.${k} = ${JSON.stringify(actual)}`);
    }
  }
  report(name, true, got.length ? got.join(", ") : "nothing sent");
}

const visible = (page, role, name) => page.getByRole(role, { name }).locator("visible=true").first();
const goto = (path) => (page) => page.goto(BASE + path, { waitUntil: "networkidle", timeout: 180000 });

(async () => {
  const browser = await chromium.launch({ executablePath: CHROMIUM });

  // ── A signed-in shopper on a phone (the stand's user, account made long ago).
  // The product page's own bag button is the phone's buy bar. ─────────────────
  const phone = await newPage(browser, { phone: true });
  let env = phone;
  await step("open a product page", env, goto("/product/p-001"), [{ event: "product_view", target_id: "p-001" }]);
  await step("like the product", env, (p) => visible(p, "button", /^like item$/i).click(), [{ event: "like_product", target_id: "p-001" }]);
  await step("unlike it", env, (p) => visible(p, "button", /^unlike item$/i).click(), [{ event: "unlike_product", target_id: "p-001" }]);
  await step("add it to the bag", env, (p) => p.locator(".fixed").getByRole("button", { name: /^add to bag$/i }).locator("visible=true").first().click(), [{ event: "add_to_cart", target_id: "p-001" }]);
  await step("open a store from the product page", env,
    (p) => p.locator('main a[target="_blank"]').locator("visible=true").first().click(),
    [{ event: "shop_click", target_id: "p-001", source: "product", store: (v) => typeof v === "string" && v.length > 0 }]);
  await step("open a store from the bag", env, async (p) => {
    await visible(p, "button", /open (cart|bag)/i).click();
    await p.waitForTimeout(600);
    await p.locator('[role="dialog"] a[target="_blank"], aside a[target="_blank"]').locator("visible=true").first().click();
  }, [{ event: "shop_click", target_id: "p-001", source: "bag" }]);

  await phone.context.close();

  // ── The same shopper at a laptop ─────────────────────────────────────────
  env = await newPage(browser);
  await env.context.route("**/api/generate-outfit", (r) => r.fulfill({ json: { imageUrl: "/og-image.png", persisted: true } }));
  // The stand has no database: the look is "saved" here.
  await env.context.route("**/api/user/looks", (r) => r.request().method() === "POST" ? r.fulfill({ json: { ok: true, dropped: [] } }) : r.fallback());
  await env.context.route("**/api/billing/checkout", (r) => r.fulfill({ status: 500, json: { error: "Stand: no checkout" } }));

  await step("open a look page", env, goto("/outfit/o-001"), [{ event: "outfit_view", target_id: "o-001" }]);
  await step("like the look", env, (p) => visible(p, "button", /^like outfit$/i).click(), [{ event: "like_outfit", target_id: "o-001" }]);
  await step("unlike it", env, (p) => visible(p, "button", /^unlike outfit$/i).click(), [{ event: "unlike_outfit", target_id: "o-001" }]);
  await step("add the whole look to the bag", env, (p) => visible(p, "button", /add all/i).click(),
    [{ event: "add_to_cart", count: (v) => Number.isInteger(v) && v > 0, productIds: (v) => Array.isArray(v) && v.length > 0 }]);

  await step("open the stylist on Browse", env, async (p) => {
    await goto("/browse")(p);
    env.sent.length = 0;
    await visible(p, "button", /open ai stylist/i).click();
  }, [{ event: "stylist_open", surface: "browse" }]);

  await step("open the builder with two pieces", env, goto("/builder?outerwear=p-001&bottom=p-002"), [{ event: "builder_open", editing: false }]);
  await step("generate a photo of the look", env, async (p) => {
    await visible(p, "button", /^save( look)?$/i).click();
    await p.getByRole("button", { name: /mannequin/i }).locator("visible=true").first().click();
  }, [{ event: "generate_start", source: "builder", style: "mannequin" }, { event: "generate_success", source: "builder", style: "mannequin" }]);
  await step("save the look", env, (p) => p.getByRole("button", { name: /^save look$/i }).locator("visible=true").last().click(),
    [{ event: "save_outfit", source: "builder", withImage: true }]);

  await step("press Subscribe", env, async (p) => {
    await goto("/subscribe?plan=basic")(p);
    env.sent.length = 0;
    await p.getByRole("button", { name: /subscribe|continue|pay/i }).locator("visible=true").first().click();
  }, [{ event: "subscribe_click", plan: "basic", signedIn: true }]);

  // Back from the bank's page: the stand's user is already on Pro, so the plan
  // reads as confirmed at once.
  await env.context.route("**/api/billing/sync", (r) => r.fulfill({ json: { ok: true } }));
  await step("back from the bank, plan confirmed", env, goto("/subscribe?plan=pro&status=return"), [{ event: "plan_upgrade", plan: "pro" }]);

  await step("browse the admin panel", env, goto("/goo-studio"), []);
  await env.context.close();

  // ── The same account a few minutes after it was made: a sign-up ───────────
  const fresh = await newPage(browser, { clock: new Date("2026-01-10T00:04:00Z") });
  await step("first page after signing up", fresh, goto("/"), [{ event: "sign_up" }]);
  await step("the next page sends it no more", fresh, goto("/browse"), []);
  await fresh.context.close();

  await browser.close();
  console.log(failed ? `\n${failed} step(s) failed` : "\nall steps passed");
  process.exit(failed ? 1 : 0);
})();
