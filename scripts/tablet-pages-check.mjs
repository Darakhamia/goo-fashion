// Product and outfit pages fit a tablet (G2-133, docs/wiki/public-site.md).
// For each language (en, uk) and theme (light, dark) it opens a product page
// and an outfit page at 768, 820 and 1024 px and checks:
//   - no sideways scroll: `scrollWidth` equals the window width;
//   - inside the main block (photo + info card) every text, link and button is
//     whole on screen;
//   - no text there is cut short: a one-line text shows at least half of
//     itself, a clamped one at least half its lines or sits in a box at
//     least 200 px wide (the old "Ov…",
//     "A T-" in a ~130 px column). A long name may still end in "…" — the
//     clamps and one-line names are by design;
//   - no two texts or buttons there overlap ("IN STOCK" on "BEST", the brand
//     on "From $129").
// At 390 px in the dark theme it also checks:
//   - the ring of a colour dot on a phone is at least 3:1 on the page;
//   - the "Show full description" button is at least 32 px.
//
//   NODE_PATH=$(npm root -g) node scripts/tablet-pages-check.mjs [--base=https://goo-fashion.com] [--product=ID] [--outfit=ID]
//
// Defaults: --product=p-001 --outfit=o-001, the demo catalogue of the stand
// (scripts/site-screens/setup.sh, --base=http://localhost:3200). On the live
// site pass real ids. Exits 1 on any failed check. Read-only: it only loads pages.
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");

const opt = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
);
const BASE = (opt.base || "https://goo-fashion.com").replace(/\/$/, "");
const PAGES = [
  ["product", `/product/${opt.product || "p-001"}`],
  ["outfit", `/outfit/${opt.outfit || "o-001"}`],
];
const LANGS = ["en", "uk"];
const THEMES = ["light", "dark"];
const WIDTHS = [768, 820, 1024];
// The phone colour dot's ring, exactly as ProductClient writes it.
const RING_CLASS = "shadow-[0_0_0_1px_var(--border)] [.dark_&]:shadow-[0_0_0_1px_var(--foreground-subtle)]";

const failures = [];
const fail = (where, what) => {
  failures.push(`${where}: ${what}`);
  console.log(`  ✗ ${what}`);
};

const browser = await chromium.launch();

async function open(lang, theme, width, path) {
  const context = await browser.newContext({
    viewport: { width, height: width < 768 ? 844 : 900 },
    ignoreHTTPSErrors: true,
  });
  await context.addCookies([{ name: "harness-guest", value: "1", url: BASE }]);
  await context.addInitScript(([l, th]) => {
    localStorage.setItem("goo-lang", l);
    localStorage.setItem("goo-theme", th);
    localStorage.setItem("goo-cookie-consent", "declined");
    localStorage.setItem("ai-tooltip-dismissed", "1");
  }, [lang, theme]);
  const page = await context.newPage();
  await page.goto(`${BASE}${path}`, { waitUntil: "load", timeout: 90_000 });
  await page.waitForTimeout(800);
  return { page, context };
}

function inspect() {
  const W = window.innerWidth;
  const out = { scrollWidth: document.documentElement.scrollWidth, width: W, offscreen: [], cut: [], overlaps: [] };
  const main = document.querySelector("main .grid") || document.querySelector(".grid");
  if (!main) return { ...out, missing: true };
  const name = (el) => `<${el.tagName.toLowerCase()}> "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}"`;
  const visible = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.visibility !== "hidden" && cs.display !== "none" && r.width > 0 && r.height > 0 && el.checkVisibility?.() !== false;
  };
  // Leaf texts: an element with its own text and no element child carrying text.
  const leaves = [...main.querySelectorAll("*")].filter((el) => {
    if (!visible(el)) return false;
    if (el.closest("[aria-hidden='true']")) return false;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    return own;
  });
  const controls = [...main.querySelectorAll("a, button")].filter(visible);
  for (const el of new Set([...leaves, ...controls])) {
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.right > W + 1) out.offscreen.push(`${name(el)} ${Math.round(r.left)}–${Math.round(r.right)}`);
  }
  for (const el of leaves) {
    const cs = getComputedStyle(el);
    const clipped = cs.overflow !== "visible" || cs.overflowX !== "visible" || cs.webkitLineClamp !== "none";
    if (!clipped) continue;
    // One line cut with "…": fails when less than half of it shows.
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth < el.scrollWidth / 2) {
      out.cut.push(`${name(el)}: ${el.clientWidth} of ${el.scrollWidth}px shown`);
    // Lines clamped: fails in a box narrower than 200 px that shows less
    // than half of the lines.
    } else if (el.scrollHeight > el.clientHeight + 1 && el.clientWidth < 200 && el.clientHeight < el.scrollHeight / 2) {
      out.cut.push(`${name(el)} clamped in ${el.clientWidth}px`);
    }
  }
  // Overlaps between leaf texts (each with its text's own box) and buttons
  // that do not contain one another. Text boxes come from a Range, so a wide
  // block with short text does not count as covering its empty part.
  const box = (el) => {
    if (el.matches("a, button")) return el.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    // Clamped text runs on past its box, hidden; only the box shows.
    const cs = getComputedStyle(el);
    if (cs.overflow === "visible" && cs.webkitLineClamp === "none") return r;
    const e = el.getBoundingClientRect();
    return new DOMRect(Math.max(r.left, e.left), Math.max(r.top, e.top),
      Math.max(0, Math.min(r.right, e.right) - Math.max(r.left, e.left)),
      Math.max(0, Math.min(r.bottom, e.bottom) - Math.max(r.top, e.top)));
  };
  const items = leaves.filter((el) => !el.closest("a, button")).concat(controls);
  const rects = items.map((el) => [el, box(el)]);
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 2 && h > 2) out.overlaps.push(`${name(a)} × ${name(b)}`);
    }
  }
  return out;
}

for (const lang of LANGS) {
  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      for (const [label, path] of PAGES) {
        const where = `${lang} ${theme} ${width} ${label}`;
        console.log(where);
        const { page, context } = await open(lang, theme, width, path);
        const r = await page.evaluate(inspect);
        if (r.missing) fail(where, "main block not found");
        if (r.scrollWidth !== r.width) fail(where, `page is ${r.scrollWidth}px wide in a ${r.width}px window`);
        for (const o of r.offscreen) fail(where, `off screen: ${o}`);
        for (const c of r.cut) fail(where, `cut short: ${c}`);
        for (const o of r.overlaps) fail(where, `overlap: ${o}`);
        await context.close();
      }
    }
  }
}

// Phone, dark theme: the colour dot's ring and the description button.
{
  const where = "en dark 390 product";
  console.log(where);
  const { page, context } = await open("en", "dark", 390, PAGES[0][1]);
  const ring = await page.evaluate((cls) => {
    const lum = (c) => {
      const m = c.match(/[\d.]+/g).slice(0, 3).map((v) => {
        const s = Number(v) / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    };
    const probe = document.createElement("span");
    probe.className = cls;
    probe.style.background = "var(--background)";
    document.body.appendChild(probe);
    const shadow = getComputedStyle(probe).boxShadow;
    const bg = getComputedStyle(probe).backgroundColor;
    probe.remove();
    // Tailwind stacks several shadow layers, most of them transparent.
    const ringColor = (shadow.match(/rgba?\([^)]+\)/g) || []).find((c) => !/,\s*0\)$/.test(c));
    if (!ringColor) return { shadow };
    const [l1, l2] = [lum(ringColor), lum(bg)].sort((a, b) => b - a);
    return { ratio: (l1 + 0.05) / (l2 + 0.05), ringColor, bg };
  }, RING_CLASS);
  if (!ringOk(ring)) fail(where, `colour dot ring: ${JSON.stringify(ring)}`);
  else console.log(`  ring ${ring.ringColor} on ${ring.bg}: ${ring.ratio.toFixed(1)}:1`);
  // A short description fits in its two lines and has no button; make it
  // long, then let the clamp re-measure (it listens to resize).
  await page.evaluate(() => {
    const p = document.querySelector("main .grid div.flex.items-start.gap-3 p");
    if (p) p.textContent = `${p.textContent} `.repeat(6);
    window.dispatchEvent(new Event("resize"));
  });
  await page.waitForTimeout(300);
  const btn = await page.evaluate(() => {
    const b = [...document.querySelectorAll("button[aria-label]")].find(
      (el) => /full description|опис/i.test(el.getAttribute("aria-label")) && el.getBoundingClientRect().width > 0,
    );
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  if (!btn) fail(where, "no \"Show full description\" button");
  else if (btn.w < 32 || btn.h < 32) fail(where, `description button is ${btn.w}×${btn.h}`);
  else console.log(`  description button ${btn.w}×${btn.h}`);
  await context.close();
}

function ringOk(ring) {
  return typeof ring.ratio === "number" && ring.ratio >= 3;
}

await browser.close();
if (failures.length) {
  console.log(`\n${failures.length} failed:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nAll checks passed.");
