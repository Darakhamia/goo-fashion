// The guest header fits and the phone menu keeps focus (G2-117,
// docs/wiki/public-site.md). For each language (uk, en) and theme (light,
// dark) it opens the home page as a guest at 390, 768, 800, 834, 1024, 1280
// and 1920 px and checks:
//   - no sideways scroll: `scrollWidth` equals the window width;
//   - every link and button of the header is whole on screen;
//   - from 768 px (the desktop header) no label wraps onto a second line.
// At 390 px it opens the menu and presses Tab, then Shift+Tab, 40 times each:
// focus must stay in the header and the menu, and go round both ways.
//
//   NODE_PATH=$(npm root -g) node scripts/header-check.mjs [--base=https://goo-fashion.com] [--shots=DIR]
//
// --shots saves the top 80 px of every page as DIR/<lang>-<theme>-<width>.png,
// for a before/after comparison. On the stand (scripts/site-screens/setup.sh,
// --base=http://localhost:3200) the cookie `harness-guest=1` makes the Clerk
// stub a guest; elsewhere the cookie means nothing and the visitor is a guest.
//
// Exits 1 on any failed check. Read-only: it only loads pages.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const SHOTS = opt.shots;
const LANGS = ["uk", "en"];
const THEMES = ["light", "dark"];
const WIDTHS = [390, 768, 800, 834, 1024, 1280, 1920];
const TABS = 40;

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const failures = [];
const fail = (where, what) => {
  failures.push(`${where}: ${what}`);
  console.log(`  ✗ ${what}`);
};

const browser = await chromium.launch();

async function open(lang, theme, width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 844 : 900 },
    ignoreHTTPSErrors: true,
  });
  await context.addCookies([{ name: "harness-guest", value: "1", url: BASE }]);
  await context.addInitScript(([l, th]) => {
    localStorage.setItem("goo-lang", l);
    localStorage.setItem("goo-theme", th);
    localStorage.setItem("goo-cookie-consent", "essential");
    localStorage.setItem("ai-tooltip-dismissed", "1");
  }, [lang, theme]);
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "load", timeout: 60_000 });
  // Signed-in/out parts of the header appear only after hydration.
  await page.waitForFunction(
    () => !!document.querySelector('header a[href="/login"]'),
    null,
    { timeout: 30_000 },
  ).catch(() => {});
  await page.waitForTimeout(500);
  return { context, page };
}

/** Header controls on screen: where they are and how many lines their text takes. */
function measure() {
  const nav = document.querySelector("header nav");
  const items = [...nav.querySelectorAll("a, button")]
    .filter((el) => el.getClientRects().length > 0)
    .map((el) => {
      const r = el.getBoundingClientRect();
      // Lines of text only: an icon beside the words sits at its own height.
      const tops = new Set();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const x of range.getClientRects()) if (x.width > 0 && x.height > 0) tops.add(Math.round(x.top / 4));
      }
      return {
        name: (el.textContent.trim() || el.getAttribute("aria-label") || "?").slice(0, 24),
        left: r.left,
        right: r.right,
        lines: tops.size,
      };
    });
  return {
    lang: document.documentElement.lang,
    scrollWidth: document.documentElement.scrollWidth,
    width: window.innerWidth,
    guest: !!nav.querySelector('a[href="/login"]'),
    items,
  };
}

for (const lang of LANGS) {
  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      const where = `${lang} ${theme} ${width}`;
      console.log(where);
      const { context, page } = await open(lang, theme, width);
      const m = await page.evaluate(measure);
      if (m.lang !== lang) fail(where, `<html lang="${m.lang}">`);
      if (!m.guest) fail(where, "no Sign in link: not a guest");
      if (m.scrollWidth !== m.width) fail(where, `page is ${m.scrollWidth} px wide, window ${m.width}`);
      for (const it of m.items) {
        if (it.left < -0.5 || it.right > m.width + 0.5) {
          fail(where, `"${it.name}" off screen (${Math.round(it.left)}–${Math.round(it.right)})`);
        }
        if (width >= 768 && it.lines > 1) fail(where, `"${it.name}" wraps onto ${it.lines} lines`);
      }
      if (SHOTS) {
        await page.screenshot({ path: `${SHOTS}/${lang}-${theme}-${width}.png`, clip: { x: 0, y: 0, width, height: 80 } });
      }
      if (width === 390) await checkMenuFocus(page, where);
      await context.close();
    }
  }
}

/** The phone menu is modal: Tab and Shift+Tab stay in the header and the menu. */
async function checkMenuFocus(page, where) {
  const burger = page.locator('header button[aria-controls="site-menu"]');
  await burger.click();
  await page.waitForSelector("#site-menu", { state: "visible" });
  await page.waitForTimeout(400);
  const lastInMenu = await page.evaluate(() => {
    const links = [...document.querySelectorAll("#site-menu a, #site-menu button")].filter((el) => el.getClientRects().length);
    return links.at(-1)?.textContent.trim();
  });
  for (const key of ["Tab", "Shift+Tab"]) {
    const seen = new Set();
    let escaped = null;
    for (let i = 0; i < TABS && !escaped; i++) {
      await page.keyboard.press(key);
      const at = await page.evaluate(() => {
        const a = document.activeElement;
        const inside = !!a && (!!a.closest("#site-menu") || !!a.closest("header"));
        return { inside, name: a ? (a.textContent.trim() || a.getAttribute("aria-label") || a.tagName).slice(0, 30) : "none" };
      });
      if (!at.inside) escaped = at.name;
      seen.add(at.name);
    }
    if (escaped) fail(where, `menu: ${key} left the menu for "${escaped}"`);
    else if (!seen.has(lastInMenu)) fail(where, `menu: ${key} never reached "${lastInMenu}"`);
    else console.log(`  menu: ${key} ×${TABS} stays in header + menu (${seen.size} stops)`);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const back = await page.evaluate(() => document.activeElement?.getAttribute("aria-controls"));
  if (back !== "site-menu") fail(where, "menu: Escape did not give focus back to the menu button");
}

await browser.close();
if (failures.length) {
  console.log(`\n${failures.length} failed:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nheader-check: all good");
