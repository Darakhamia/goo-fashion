// Opens pages of a running site again and again in a fresh browser and counts
// React error #418 — the server HTML did not match the first client render, so
// React threw the page away and drew it again (G2-69, docs/wiki/public-site.md).
// The error depends on timing (what finished downloading before React
// hydrated), so one clean open proves nothing: run many.
//
//   NODE_PATH=$(npm root -g) node scripts/hydration-check.mjs [--base=https://goo-fashion.com] [--runs=20] [/ /browse /builder]
//
// Exits 1 if any open of any page logged #418. Read-only: it only loads pages.
import { createRequire } from "node:module";

// The preinstalled Playwright lives outside the project (NODE_PATH); only
// require() looks there.
const { chromium } = createRequire(import.meta.url)("playwright");

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")));
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const RUNS = Number(opt.runs || 20);
const PAGES = args.filter((a) => !a.startsWith("--"));
if (PAGES.length === 0) PAGES.push("/", "/browse", "/builder");

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const path of PAGES) {
    let bad = 0;
    for (let i = 0; i < RUNS; i++) {
      // A new context each time: empty cache and storage, like a first visit.
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
      // Hydration can finish after "load"; give it time to throw.
      await page.waitForTimeout(2500);
      if (errors.some((e) => /#418|418\b.*hydrat|Hydration failed/i.test(e))) bad++;
      await context.close();
    }
    console.log(`${path}: #418 in ${bad} of ${RUNS} opens`);
    failed += bad;
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
