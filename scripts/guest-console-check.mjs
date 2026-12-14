// What a guest sees (G2-80, docs/wiki/public-site.md): opens the home page,
// /browse, a product and a journal article in a fresh browser, without signing
// in, and lists every console error and uncaught exception. Then opens Saved
// and Profile and checks they land on our own /login with the way back.
//
// On each page it also counts what the guest downloaded from Clerk. Neither
// the core (clerk.browser.js, ~90 KB, G2-162) nor the window code (ui-common,
// vendors, framework… ~215 KB, G2-103) loads for a guest until a sign-in or
// sign-up window opens, or until the page is done: at least 4 s after `load`,
// when the browser is idle (docs/wiki/auth-users.md). A page whose Clerk code
// starts loading earlier than that fails: it shares the connection and the
// main thread with the first screen.
//
//   NODE_PATH=$(npm root -g) node scripts/guest-console-check.mjs [--base=https://goo-fashion.com] [--map=127.0.0.1]
//
// --map serves the base host from that address (a local `next start` behind
// HTTPS on :443), as in guest-signup-check.mjs.
//
// Then it opens /login and /register cold, with and without Data Saver: Clerk's
// form must show within 2 s of `load` (the core is not held back there).
//
// Exits 1 on any console error, early Clerk code, a wrong redirect or a slow form.
// Read-only: it only loads pages.
import { createRequire } from "node:module";

// The preinstalled Playwright lives outside the project (NODE_PATH); only
// require() looks there.
const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const HOST = new URL(BASE).hostname;
const CONTEXT = { ignoreHTTPSErrors: Boolean(opt.map) };
// Clerk JS files other than its entry are its window code: lazy chunks named
// `<chunk>_clerk.browser_<hash>_<version>.js` on Clerk's host.
const CLERK_UI_CHUNK = /\/npm\/@clerk\/clerk-js@[^/]+\/dist\/[^/]+_clerk\.browser_[^/]+\.js$/;
// The core itself, under its major version and then its exact one.
const CLERK_CORE = /\/npm\/@clerk\/clerk-js@[^/]+\/dist\/clerk\.browser\.js$/;
const SETTLE_MS = 4000;
// The core and the window code may load on their own no sooner than this after
// `load` (preloadClerkUiWhenIdle waits 4 s; a little slack for timer drift).
const EARLIEST_MS = 3800;

/** First link on `path` whose address starts with `prefix`. */
async function firstLink(browser, path, prefix) {
  const context = await browser.newContext(CONTEXT);
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
  const href = await page.$$eval(
    "a[href]",
    (as, p) => as.map((a) => a.getAttribute("href")).find((h) => h && h.startsWith(p) && h.length > p.length),
    prefix,
  );
  await context.close();
  return href;
}

// Clerk's sign-in or sign-up form on screen within FORM_MS of `load`; 0 or 1 failure.
const FORM_MS = 2000;
async function formShows(page, label) {
  await page.waitForLoadState("load");
  const seen = await page
    .waitForSelector(".cl-formButtonPrimary, .cl-socialButtonsBlockButton", { state: "visible", timeout: 15000 })
    .then(() => page.evaluate(() => Math.round(performance.now() - (performance.getEntriesByType("navigation")[0]?.loadEventEnd ?? 0))))
    .catch(() => null);
  const ok = seen !== null && seen <= FORM_MS;
  console.log(`${label}: Clerk form ${seen === null ? "never shown" : `shown ${seen} ms after load`} ${ok ? "ok" : "SLOW"}`);
  return ok ? 0 : 1;
}

(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({
    ...(opt.map && {
      args: [`--host-resolver-rules=MAP ${HOST} ${opt.map}`],
      ...(proxy && { proxy: { server: proxy, bypass: HOST } }),
    }),
  });
  let failed = 0;

  const product = await firstLink(browser, "/browse", "/product/");
  const article = await firstLink(browser, "/blog", "/blog/");
  const pages = ["/", "/browse", product, article].filter(Boolean);
  if (pages.length < 4) {
    console.log(`could not find a product or an article link (product=${product}, article=${article})`);
    failed++;
  }

  for (const path of pages) {
    // A new context each time: no cookies, no storage, like a first visit.
    const context = await browser.newContext({ ...CONTEXT, viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = [];
    const clerk = [];
    page.on("requestfinished", async (r) => {
      const url = r.url();
      // Clerk's own host for this site (clerk.<domain>), not its image CDN or telemetry.
      if (!new URL(url).hostname.startsWith("clerk.")) return;
      const sizes = await r.sizes().catch(() => null);
      clerk.push({ url, bytes: sizes ? sizes.responseBodySize + sizes.responseHeadersSize : 0 });
    });
    page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
    // Prefetches of the links on screen run after load.
    await page.waitForTimeout(SETTLE_MS);
    await page.mouse.wheel(0, 20000);
    await page.waitForTimeout(SETTLE_MS);
    const ui = clerk.filter((c) => CLERK_UI_CHUNK.test(new URL(c.url).pathname));
    const core = clerk.filter((c) => CLERK_CORE.test(new URL(c.url).pathname));
    const held = [...core, ...ui];
    // When each core or window-code file started, in ms after `load`, by the page's own clock.
    const started = await page.evaluate((urls) => {
      const load = performance.getEntriesByType("navigation")[0]?.loadEventEnd ?? 0;
      return urls.map((u) => {
        const e = performance.getEntriesByName(u, "resource")[0];
        return e ? Math.round(e.startTime - load) : null;
      });
    }, held.map((c) => c.url));
    // A file reached through a redirect (clerk-js@5 → clerk-js@5.128.3) has no
    // timing entry of its own: it started no sooner than the first one that has.
    const known = started.filter((t) => t !== null);
    const first = known.length ? Math.min(...known) : null;
    const early = held.filter((_, i) => (started[i] ?? first) === null || (started[i] ?? first) < EARLIEST_MS);
    const kb = (list) => Math.round(list.reduce((n, c) => n + c.bytes, 0) / 1024);
    const from = (list) => {
      const t = started.filter((s, i) => s !== null && list.includes(held[i]));
      return t.length ? ` from ${Math.min(...t)} ms after load` : "";
    };
    console.log(
      `${path}: ${errors.length} console error(s); Clerk ${kb(clerk)} KB in ${clerk.length} request(s), ` +
        `core ${kb(core)} KB${from(core)}, window code ${kb(ui)} KB${from(ui)}`,
    );
    for (const e of errors) console.log(`  - ${e.slice(0, 300)}`);
    for (const c of early) console.log(`  - Clerk code within ${EARLIEST_MS} ms of load: ${c.url}`);
    failed += errors.length + early.length;
    await context.close();
  }

  for (const path of ["/saved", "/profile"]) {
    const context = await browser.newContext(CONTEXT);
    const page = await context.newPage();
    await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60000 });
    const url = new URL(page.url());
    const ok =
      url.origin === new URL(BASE).origin &&
      url.pathname.startsWith("/login") &&
      url.searchParams.get("redirect_url") === path;
    console.log(`${path} as a guest → ${page.url()} ${ok ? "ok" : "WRONG"}`);
    if (!ok) failed++;
    failed += await formShows(page, `${path} → /login`);
    await context.close();
  }

  // A cold /login and /register show Clerk's form soon after `load`, Data Saver
  // or not: the guest's held-back core comes at once there (G2-162).
  for (const path of ["/login", "/register"]) {
    for (const saveData of [false, true]) {
      const context = await browser.newContext(CONTEXT);
      if (saveData) {
        await context.addInitScript(() => {
          Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
        });
      }
      const page = await context.newPage();
      await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
      failed += await formShows(page, `${path}${saveData ? " (Data Saver)" : ""}`);
      await context.close();
    }
  }

  await browser.close();
  process.exit(failed ? 1 : 0);
})();
