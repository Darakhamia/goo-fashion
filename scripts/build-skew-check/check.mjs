// G2-161: after a deploy the site reloads once by itself instead of a white
// "Application error" screen. Needs proxy.mjs on :3000 and two builds of the
// site: OLD (opened first) and NEW (the deploy), each in its own copy with
// `next start` on its own port. See docs/wiki/public-site.md, "Как проверить".
//
// Usage: NODE_PATH=$(npm root -g) node scripts/build-skew-check/check.mjs \
//          --mode=/path/to/mode --old=3001:/copy/old/.next --new=3002:/copy/new/.next
// Exit code 0 when every scenario passes.
import { createRequire } from "node:module";
import fs from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=");
const [oldPort, oldDir] = arg("old").split(":");
const [newPort, newDir] = arg("new").split(":");
const mode = (page, files = page) => fs.writeFileSync(arg("mode"), `${page} ${files}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = "http://localhost:3000";
const onlyOld = fs.readdirSync(`${oldDir}/static/chunks`).find((f) => f.endsWith(".js") && !fs.existsSync(`${newDir}/static/chunks/${f}`));

async function run(name, expectLoads, fn) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  // A test Clerk key makes the middleware send a new browser to Clerk first;
  // these cookies skip that, and Clerk's own script is not needed here.
  await ctx.addCookies(["__clerk_db_jwt", "__client_uat"].map((name) => ({ name, value: name === "__client_uat" ? "0" : "x", url: BASE })));
  await ctx.route(/clerk\.accounts\.dev/, (r) => r.abort());
  const page = await ctx.newPage();
  let loads = 0;
  page.on("request", (r) => { if (r.resourceType() === "document" && r.frame() === page.mainFrame()) loads++; });
  await fn(page);
  const text = (await page.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  const white = /Application error/.test(text) || text === "";
  const ok = !white && loads === expectLoads;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: page loads ${loads} (want ${expectLoads}), ${white ? "WHITE SCREEN" : "page shown"}`);
  await browser.close();
  return ok;
}

{
  const results = [
    // A swap that lasts: one reload, then no loop and no white screen.
    await run("swap that lasts", 2, async (p) => { mode(newPort, oldPort); await p.goto(`${BASE}/about`); await wait(5000); }),
    // The swap ends after the first failure: the one reload lands on the new build.
    await run("swap that ends", 2, async (p) => {
      mode(newPort, oldPort);
      p.on("response", (r) => { if (r.status() === 404 && r.url().includes("/_next/static/")) mode(newPort); });
      await p.goto(`${BASE}/about`); await wait(5000);
    }),
    // Old tab, a link after the deploy: Next itself loads the new page whole.
    await run("old tab, link", 2, async (p) => {
      mode(oldPort); await p.goto(`${BASE}/`); await wait(3000); mode(newPort);
      await p.evaluate(() => document.querySelector('a[href="/about"]').click()); await wait(5000);
    }),
    // Old tab, a lazy file of the old build after the deploy: one reload; a
    // second failure right after does not reload again.
    await run("old tab, lazy file", 2, async (p) => {
      mode(oldPort); await p.goto(`${BASE}/`); await wait(3000); mode(newPort);
      await p.evaluate((f) => { import(`/_next/static/chunks/${f}`); }, onlyOld).catch(() => {}); await wait(4000);
      await p.evaluate(() => { import(`/_next/static/chunks/missing-${Date.now()}.js`); }).catch(() => {}); await wait(3000);
    }),
  ];
  process.exit(results.every(Boolean) ? 0 : 1);
}
