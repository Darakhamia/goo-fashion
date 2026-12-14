// Layout shift (CLS) of public pages, as a new guest sees them (G2-169,
// docs/wiki/public-site.md). For each page and width it opens a fresh browser
// (no cookies, no localStorage — like a first visit), records every
// `layout-shift` entry with PerformanceObserver (buffered, so shifts before
// the observer count too), scrolls nothing, waits until the page is quiet and
// prints the sum of all shifts (CLS of a short visit) and, for every shift, the elements that moved: tag, classes,
// the box before and after.
//
//   NODE_PATH=$(npm root -g) node scripts/cls-check.mjs [--base=https://goo-fashion.com]
//     [--runs=3] [--widths=390,1280] [--pages=/,/browse] [--limit=0.01] [--lang=en]
//     [--json=FILE] [--css=FILE] [--font-delay=MS] [--shots=DIR] [--theme=light]
//
// Default pages: /, /browse, /c/tops, /brands/nike, the first product of
// /c/tops and the first outfit of the home page (found on the page itself).
// --lang=uk sets `goo-lang` before the page loads (a returning Ukrainian
// visitor); without it the visitor is new and the browser language is en-US.
// --css adds the rules of FILE to every page before it loads (an adopted
// stylesheet, so React does not remove it) — to try a CSS fix on the live
// site before it is deployed. --font-delay holds every .woff2 for MS
// milliseconds: the font always arrives after the first paint, the worst
// case of a slow network. --shots saves the first screen of the last run,
// after the fonts have loaded, as DIR/<page>-<width>.png. A new visitor gets
// the dark theme; --theme=light sets `goo-theme` before the page loads.
// Exits 1 when the worst run of any page is above --limit. Read-only.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => {
    const [k, ...v] = a.slice(2).split("=");
    return [k, v.join("=")];
  }),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const RUNS = Number(opt.runs || 3);
const WIDTHS = (opt.widths || "390,1280").split(",").map(Number);
const LIMIT = Number(opt.limit ?? 0.01);
const LANG = opt.lang || "";
const CSS = opt.css ? readFileSync(opt.css, "utf8") : "";
const FONT_DELAY = Number(opt["font-delay"] || 0);
const SHOTS = opt.shots;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();

async function firstLink(path, re) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 60_000 });
  const href = await page.evaluate((src) => {
    const r = new RegExp(src);
    const a = [...document.querySelectorAll("a[href]")].find((x) => r.test(x.getAttribute("href")));
    return a ? a.getAttribute("href") : null;
  }, re.source);
  await ctx.close();
  return href;
}

let PAGES;
if (opt.pages) PAGES = opt.pages.split(",");
else {
  PAGES = ["/", "/browse", "/c/tops", "/brands/nike"];
  const product = await firstLink("/c/tops", /^\/product\/[0-9a-f-]{36}$/);
  const outfit = await firstLink("/", /^\/outfit\/[0-9a-z-]+$/);
  if (product) PAGES.push(product);
  if (outfit) PAGES.push(outfit);
}


async function measure(path, width, shot) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 768 ? 844 : 900 },
    deviceScaleFactor: 1,
    isMobile: width < 768,
    hasTouch: width < 768,
    locale: "en-US",
    ignoreHTTPSErrors: true,
  });
  await ctx.addInitScript(([lang, theme]) => {
    try {
      if (lang) localStorage.setItem("goo-lang", lang);
      if (theme) localStorage.setItem("goo-theme", theme);
    } catch {}
    window.__shifts = [];
    const name = (n) => {
      if (!n || n.nodeType !== 1) return n ? `#${n.nodeName}` : "?";
      const cls = typeof n.className === "string" ? n.className.trim().split(/\s+/).slice(0, 8).join(".") : "";
      const label = n.getAttribute("aria-label") || (n.textContent || "").trim().slice(0, 30);
      return `${n.tagName.toLowerCase()}${cls ? "." + cls : ""}${label ? ` "${label}"` : ""}`;
    };
    const r = (b) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)}`;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.__shifts.push({
          t: Math.round(e.startTime),
          value: e.value,
          input: e.hadRecentInput,
          sources: (e.sources || []).map((s) => ({
            node: name(s.node),
            from: r(s.previousRect),
            to: r(s.currentRect),
          })),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  }, [LANG, opt.theme || ""]);
  if (CSS) await ctx.addInitScript((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, CSS);
  if (FONT_DELAY) await ctx.route(/\.woff2$/, async (route) => {
    const res = await route.fetch();
    await new Promise((r) => setTimeout(r, FONT_DELAY));
    await route.fulfill({ response: res });
  });
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 90_000 });
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  if (shot) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: shot });
  }
  const shifts = await page.evaluate(() => window.__shifts);
  await ctx.close();
  // The script never clicks or types, yet in phone emulation (isMobile)
  // Chromium marks the shifts of the first second `hadRecentInput`. A real
  // visitor who has not touched the screen gets them counted, so all count.
  const cls = shifts.reduce((a, s) => a + s.value, 0);
  return { cls, shifts };
}

const results = [];
let worst = 0;
for (const path of PAGES) {
  for (const width of WIDTHS) {
    const runs = [];
    const name = path.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "-").slice(0, 40) || "home";
    for (let i = 0; i < RUNS; i++) {
      runs.push(await measure(path, width, SHOTS && i === RUNS - 1 ? `${SHOTS}/${name}-${width}.png` : null));
    }
    const values = runs.map((r) => r.cls);
    const max = Math.max(...values);
    worst = Math.max(worst, max);
    console.log(`${max > LIMIT ? "✗" : "✓"} ${path} ${width}: ${values.map((v) => v.toFixed(4)).join(" / ")}`);
    for (const [i, run] of runs.entries()) {
      for (const s of run.shifts) {
        if (s.value < 0.0005) continue;
        console.log(`    run ${i + 1} @${s.t}ms ${s.value.toFixed(4)}${s.input ? " (input)" : ""}`);
        for (const src of s.sources) console.log(`      ${src.node}  ${src.from} → ${src.to}`);
      }
    }
    results.push({ path, width, values, runs });
  }
}
await browser.close();
if (opt.json) writeFileSync(opt.json, JSON.stringify(results, null, 2));
console.log(`worst ${worst.toFixed(4)} (limit ${LIMIT})`);
process.exit(worst > LIMIT ? 1 : 0);
