#!/usr/bin/env node
/**
 * Ukrainian pages check (G2-105): opens the shop's main pages with the
 * language set to Ukrainian and lists any interface text still in English —
 * visible text and the labels screen readers read (`aria-label`, `title`,
 * `placeholder`). Also catches English number grouping ("14,315") in counts
 * and prices.
 *
 * What is not interface text — product, brand, store and outfit names, a
 * product's description, material and colour names, an article's title — is
 * marked `translate="no"` in the markup (the HTML way to say "do not
 * translate"; Chrome's page translation honours it too). The check skips those
 * elements and cuts their text out of other text and labels, so "Pace Tee
 * photos" is checked as " photos".
 *
 *   node scripts/uk-pages-check.mjs                       # http://localhost:3300
 *   node scripts/uk-pages-check.mjs --base=https://goo-fashion.com
 *   node scripts/uk-pages-check.mjs --lang=en --save=DIR  # English text, saved for a diff
 *   node scripts/uk-pages-check.mjs --only=product,outfit
 *
 * The product and outfit pages are the first ones `/browse` links to; the brand
 * page is the first brand on `/brands`. Exit code 1 when anything English is
 * found (with --lang=uk).
 *
 * Needs Playwright (preinstalled in the cloud container; elsewhere
 * NODE_PATH=<dir with playwright-core>).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const BASE = arg("base", "http://localhost:3300").replace(/\/$/, "");
const LANG = arg("lang", "uk");
const SAVE = arg("save", "");
const ONLY = arg("only", "");

let pw;
try { pw = require("playwright"); } catch { pw = require("playwright-core"); }
const executablePath = process.env.CHROMIUM_PATH;

// Words that read the same in Ukrainian copy: the brand, abbreviations, sizes,
// currency codes and the like. Matched as whole Latin words.
const ALLOWED = new Set([
  "GOO", "AI", "Fashion", "OK", "ID", "FAQ", "SEO",
  "XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL", "EU", "US", "UK", "IT", "FR",
  "USD", "EUR", "GBP", "UAH", "PLN", "CHF", "CAD", "AUD", "JPY",
  "Instagram", "TikTok", "Pinterest", "Telegram", "Facebook", "Google", "Apple", "Visa", "Mastercard", "monobank",
  "Email", "email", "e-mail", "Cookie", "cookie", "cookies",
  // The language switcher names both languages by their codes.
  "EN", "UA",
]);

// Labels another task owns: the footer's language switcher (G2-106 translates
// its aria-label). Listed so this check stays about the pages; remove once
// G2-106 is merged.
const KNOWN = new Set(["aria-label: English", "aria-label: Language / Мова"]);

async function firstHref(page, url, selector) {
  await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(selector, { timeout: 30000 }).catch(() => {});
  return page.$eval(selector, (a) => a.getAttribute("href")).catch(() => null);
}

/** Runs in the page: every visible text node and label, with names cut out. */
function collect() {
  const isHidden = (el) => {
    if (!el) return false;
    if (typeof el.checkVisibility === "function") {
      return !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: true });
    }
    const cs = getComputedStyle(el);
    return cs.display === "none" || cs.visibility === "hidden";
  };
  // Hidden from a screen reader as well as from the eye.
  const ariaHidden = (el) => !!el.closest("[aria-hidden='true']");
  const noTranslate = (el) => !!el.closest("[translate='no']");

  // Names on this page, longest first, so a label can be checked without them.
  const names = [...new Set(
    [...document.querySelectorAll("[translate='no']")]
      .map((el) => (el.textContent || "").replace(/\s+/g, " ").trim())
      .filter((t) => t.length > 1),
  )].sort((a, b) => b.length - a.length);
  const stripNames = (s) => {
    let out = ` ${s.replace(/\s+/g, " ")} `;
    for (const n of names) out = out.split(n).join(" ");
    return out.replace(/\s+/g, " ").trim();
  };

  const found = [];
  const root = document.body;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
    const text = (n.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (noTranslate(el) || isHidden(el)) continue;
    found.push({ kind: "text", text: stripNames(text), raw: text, where: describe(el) });
  }
  for (const el of root.querySelectorAll("[aria-label],[title],[placeholder]")) {
    if (isHidden(el) || ariaHidden(el)) continue;
    for (const attr of ["aria-label", "title", "placeholder"]) {
      const v = el.getAttribute(attr);
      if (!v || !v.trim()) continue;
      const own = el.getAttribute("translate") === "no" && attr !== "aria-label" ? "" : stripNames(v);
      found.push({ kind: attr, text: own, raw: v.trim(), where: describe(el) });
    }
  }
  return found;

  function describe(el) {
    const tag = el.tagName.toLowerCase();
    const cls = (el.getAttribute("class") || "").split(/\s+/).slice(0, 2).join(".");
    return cls ? `${tag}.${cls}` : tag;
  }
}

function englishWords(text) {
  // Latin words of two letters or more, minus the allowed ones.
  const words = text.match(/[A-Za-z][A-Za-z'’-]*[A-Za-z]/g) ?? [];
  // A Ukrainian sentence that quotes names ("Продають SSENSE, Farfetch"):
  // a capitalised Latin word inside Cyrillic text is taken for a name. A
  // lower-case one ("Показати more") is still English.
  const ukrainian = /[А-Яа-яІіЇїЄєҐґ]/.test(text);
  return words.filter((w) =>
    !ALLOWED.has(w) && !ALLOWED.has(w.replace(/[’']s$/, "")) && !(ukrainian && /^[A-Z]/.test(w)));
}

function englishNumber(text) {
  // 14,315 or $1,016: English grouping. Ukrainian groups with a space.
  return /\d,\d{3}(?!\d)/.test(text);
}

const PAGES = [
  ["home", "/"],
  ["browse", "/browse"],
  ["browse-outfits", "/browse?view=outfits"],
  ["category", "/c/tops"],
  ["brand", null],
  ["product", null],
  ["outfit", null],
];

const browser = await pw.chromium.launch(executablePath ? { executablePath } : {});
let failures = 0;
const saved = {};
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const probe = await ctx.newPage();
  const productHref = await firstHref(probe, "/browse", "a[href^='/product/']");
  const outfitHref = await firstHref(probe, "/browse?view=outfits", "a[href^='/outfit/']");
  const brandHref = await firstHref(probe, "/brands", "a[href^='/brands/']");
  await probe.close();
  await ctx.close();
  const urls = Object.fromEntries(PAGES.map(([k, u]) => [k, u]));
  urls.product = productHref;
  urls.outfit = outfitHref;
  urls.brand = brandHref;

  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: width < 768 ? 844 : 900 },
      isMobile: width < 768,
      hasTouch: width < 768,
    });
    await context.addInitScript((lang) => {
      try { localStorage.setItem("goo-lang", lang); localStorage.setItem("goo-cookie-consent", "essential"); } catch {}
    }, LANG);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const [key] of PAGES) {
      if (ONLY && !ONLY.split(",").includes(key)) continue;
      const url = urls[key];
      if (!url) { console.log(`! ${key}: no link found, skipped`); failures++; continue; }
      errors.length = 0;
      const res = await page.goto(`${BASE}${url}`, { waitUntil: "load", timeout: 60000 });
      await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(800);
      let items = await page.evaluate(collect);
      // The catalogue's filter panel: opened, every section unfolded, read too.
      if (key.startsWith("browse")) {
        const button = page.locator("[data-filters-button]:visible").first();
        if (await button.count()) {
          await button.click();
          await page.waitForTimeout(700);
          const folded = page.locator("[role='dialog'] button[aria-expanded='false']:visible");
          for (let n = await folded.count(); n > 0; n--) {
            await folded.first().click().catch(() => {});
            await page.waitForTimeout(80);
          }
          const panel = await page.evaluate(collect);
          items = items.concat(panel.map((i) => ({ ...i, where: `filters › ${i.where}` })));
        }
      }
      const crashed = await page.evaluate(() => document.body.innerText.includes("Application error"));
      const label = `${key} ${width}px ${url}`;
      saved[label] = items.map((i) => `${i.kind}: ${i.raw ?? i.text}`);
      if (LANG !== "uk") { console.log(`${label}: ${items.length} strings`); continue; }
      const lang = await page.evaluate(() => document.documentElement.lang);
      const bad = [];
      if (lang !== "uk") bad.push(`<html lang="${lang}">`);
      if (res && res.status() >= 400) bad.push(`HTTP ${res.status()}`);
      if (crashed) bad.push(`page crashed in the browser: ${errors.join(" | ").slice(0, 300)}`);
      const seen = new Set();
      for (const i of items) {
        if (KNOWN.has(`${i.kind}: ${i.raw ?? i.text}`)) continue;
        const words = englishWords(i.text);
        const num = englishNumber(i.text);
        if (!words.length && !num) continue;
        const line = `${i.kind}: "${(i.raw ?? i.text).slice(0, 90)}"${words.length ? ` [${words.slice(0, 4).join(" ")}]` : " [1,000]"}  (${i.where})`;
        if (seen.has(line)) continue;
        seen.add(line);
        bad.push(line);
      }
      console.log(`${bad.length ? "✗" : "✓"} ${label}${bad.length ? ` — ${bad.length}` : ""}`);
      for (const b of bad) console.log(`    ${b}`);
      failures += bad.length;
    }
    await context.close();
  }
} finally {
  await browser.close();
}

if (SAVE) {
  fs.mkdirSync(SAVE, { recursive: true });
  const file = path.join(SAVE, `uk-pages-${LANG}.json`);
  fs.writeFileSync(file, JSON.stringify(saved, null, 1));
  console.log(`saved ${file}`);
}
if (LANG === "uk") {
  console.log(failures ? `\n${failures} English strings` : "\nNo English interface text.");
  process.exit(failures ? 1 : 0);
}
