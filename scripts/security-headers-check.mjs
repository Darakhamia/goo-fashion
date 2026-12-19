// Browser protection headers (G2-178, docs/wiki/database-deploy.md).
//
// 1. Headers: asks pages, an API, a static file, a 404 and a redirect for
//    their headers. Each must carry X-Frame-Options: DENY, CSP frame-ancestors
//    'none', nosniff, the referrer and permissions policies and the report-only
//    content policy, and no `x-powered-by` (a bare config redirect: only that).
// 2. --browser: opens the pages a visitor uses — home with cookies accepted
//    (analytics on), catalogue, a product, sign-in and sign-up (Clerk's forms),
//    plans and the payment page, the stylist window, the builder, outfit
//    images — and lists every console error, uncaught exception and content
//    policy violation (report-only: the browser logs what it would block).
//    Then puts /login into a frame on another site and checks it is refused.
//
//   node scripts/security-headers-check.mjs [--base=https://goo-fashion.com]
//   NODE_PATH=$(npm root -g) node scripts/security-headers-check.mjs --browser [--inject]
//
// --inject tries the headers of this checkout (src/lib/security-headers.ts) on
// a site that does not send them yet — prod before the deploy: the browser gets
// them on every page and frame it opens. The header check is skipped then.
//
// Exits 1 on any missing header, console error, violation or a frame that
// loads. Read-only: it only loads pages; the payment step stops before the bank.
import { createRequire } from "node:module";
import { securityHeaders } from "../src/lib/security-headers.ts";

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => {
    const [k, ...v] = a.slice(2).split("=");
    return [k, v.length ? v.join("=") : true];
  }),
);
const BASE = String(opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const OURS = securityHeaders(process.env);
const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);
// A server that answers 4xx/5xx (a down image store, a failing API) is logged
// by the browser as "Failed to load resource" — not something a header causes.
// Listed apart; --strict counts them as problems too.
const serverErrors = [];

// ── 1. Headers ──────────────────────────────────────────────────────────────
const HEADER_URLS = [
  "/", "/browse", "/login", "/subscribe", "/goo-studio", "/api/health",
  "/robots.txt", "/fonts/does-not-exist.woff2", "/no-such-page-g2-178", "/signup",
];

function checkHeaders(where, h) {
  const want = {
    "x-frame-options": (v) => v?.toUpperCase() === "DENY",
    "content-security-policy": (v) => /frame-ancestors 'none'/.test(v ?? ""),
    "content-security-policy-report-only": (v) => /default-src/.test(v ?? ""),
    "x-content-type-options": (v) => v === "nosniff",
    "referrer-policy": (v) => v === "strict-origin-when-cross-origin",
    "permissions-policy": (v) => ["camera=()", "microphone=()", "geolocation=()"].every((p) => v?.includes(p)),
  };
  for (const [name, ok] of Object.entries(want)) {
    if (!ok(h.get(name))) fail(where, `${name} is ${JSON.stringify(h.get(name))}`);
  }
  if (h.get("x-powered-by")) fail(where, `x-powered-by: ${h.get("x-powered-by")}`);
}

if (!opt.inject) {
  for (const path of HEADER_URLS) {
    const res = await fetch(BASE + path, { redirect: "manual" });
    // Next sends the redirects of next.config.ts (/signup → /register) bare,
    // without headers() — there is no page to frame or sniff; the page it
    // leads to carries them. Only `x-powered-by` is checked there.
    if (res.status >= 300 && res.status < 400 && !res.headers.get("x-frame-options")) {
      if (res.headers.get("x-powered-by")) fail(`${res.status} ${path}`, `x-powered-by: ${res.headers.get("x-powered-by")}`);
    } else checkHeaders(`${res.status} ${path}`, res.headers);
  }
  console.log(`Headers: ${HEADER_URLS.length} addresses checked.`);
}

// ── 2. Browser ──────────────────────────────────────────────────────────────
if (opt.browser) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });

  if (opt.inject) {
    // Our headers on every page and frame of the site, in place of its own.
    const host = new URL(BASE).host;
    await context.route(
      (url) => url.host === host,
      async (route) => {
        if (!["document"].includes(route.request().resourceType())) return route.continue();
        const response = await route.fetch({ maxRedirects: 0 });
        const headers = { ...response.headers() };
        for (const { key } of OURS) delete headers[key.toLowerCase()];
        delete headers["x-powered-by"];
        for (const { key, value } of OURS) headers[key.toLowerCase()] = value;
        await route.fulfill({ response, headers });
      },
    );
  }

  // The browser fires `securitypolicyviolation` for report-only rules too.
  await context.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__cspViolations.push(`${e.disposition} ${e.effectiveDirective} ← ${e.blockedURI || "inline"} (${e.sourceFile || ""}:${e.lineNumber})`);
    });
    try {
      localStorage.setItem("goo-cookie-consent", "accepted");
    } catch {}
  });

  const page = await context.newPage();
  let label = "";
  page.on("console", (m) => {
    if (m.type() === "error" && /^Failed to load resource: the server responded/.test(m.text())) return;
    if (m.type() === "error" || /Content.Security.Policy/i.test(m.text())) fail(label, `console: ${m.text().slice(0, 300)}`);
  });
  // "Failed to load resource" names no address: log the failing ones here.
  page.on("response", (r) => {
    if (r.status() < 400) return;
    const line = `${label}: ${r.status()} ${r.url().slice(0, 140)}`;
    if (opt.strict) fail(label, `server answered ${r.status()} ${r.url().slice(0, 140)}`);
    else serverErrors.push(line);
  });
  page.on("pageerror", (e) => fail(label, `exception: ${e.message.slice(0, 300)}`));
  const offsite = new Set();
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol === "https:" && u.host !== new URL(BASE).host && r.resourceType() !== "image") offsite.add(`${r.resourceType()} ${u.host}`);
  });

  async function visit(name, path, act) {
    label = name;
    await page.goto(BASE + path, { waitUntil: "load" });
    if (act) await act();
    // Clerk's core loads for a guest once the page is idle (G2-162); give it
    // and analytics time to run.
    await page.waitForTimeout(6000);
    const v = await page.evaluate(() => window.__cspViolations.splice(0));
    for (const line of v) fail(name, `CSP ${line}`);
    console.log(`${name.padEnd(10)} ${page.url().replace(BASE, "")}  ${v.length} violations`);
  }

  await visit("home", "/");
  await visit("browse", "/browse");
  const product = await page.locator('a[href^="/product/"]').first().getAttribute("href").catch(() => null);
  if (product) await visit("product", product);
  else fail("product", "no product link on /browse");
  await visit("login", "/login", async () => {
    await page.locator('input[name="identifier"]').waitFor({ timeout: 15000 }).catch(() => fail("login", "Clerk's form did not show"));
  });
  await visit("register", "/register", async () => {
    await page.locator('input[name="emailAddress"], input[name="identifier"]').first().waitFor({ timeout: 15000 }).catch(() => fail("register", "Clerk's form did not show"));
  });
  // A guest's payment page sends them to sign up first; the bank's page is
  // a top-level navigation (window.location), which no rule here touches.
  await visit("subscribe", "/subscribe?plan=pro");
  await visit("plans", "/plans");
  await visit("stylist", "/ai-stylist", async () => {
    await page.getByRole("button", { name: /ask the stylist/i }).first().click().catch(() => fail("stylist", "no “Ask the stylist” button"));
    await page.getByRole("textbox").last().waitFor({ timeout: 15000 }).catch(() => fail("stylist", "the chat box did not open"));
  });
  await visit("builder", "/builder");
  await visit("images", "/look-images");

  // Framing: another site puts /login into an iframe.
  label = "frame";
  const framer = await context.newPage();
  // Same scheme as the site, or mixed content stops the frame before our headers do.
  const framerUrl = `${new URL(BASE).protocol}//framer.example/`;
  await framer.route(framerUrl, (r) =>
    r.fulfill({ contentType: "text/html", body: `<iframe src="${BASE}/login" width="800" height="600"></iframe>` }),
  );
  await framer.goto(framerUrl);
  await framer.waitForTimeout(5000);
  // A refused frame shows the browser's error page instead of ours.
  const child = framer.frames().find((f) => f !== framer.mainFrame());
  const refused = child?.url().startsWith("chrome-error:");
  if (!refused) fail("frame", `${BASE}/login loaded inside another site's frame`);
  else console.log("frame      /login in another site's frame: refused");

  console.log(`\nOther hosts the pages called: ${[...offsite].sort().join(", ") || "none"}`);
  await browser.close();
}

if (serverErrors.length) {
  console.log(`\n${serverErrors.length} server error(s), not from headers (--strict to fail on them):`);
  for (const line of serverErrors.slice(0, 10)) console.log(`  ${line}`);
  if (serverErrors.length > 10) console.log(`  … and ${serverErrors.length - 10} more`);
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log("\nNo problems.");
