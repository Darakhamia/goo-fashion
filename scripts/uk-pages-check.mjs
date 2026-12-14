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
 * photos" is checked as " photos". On brand and category pages the chips that
 * name a brand or a brand line are marked so too (G2-110), so brand names are
 * not counted as English.
 *
 *   node scripts/uk-pages-check.mjs                       # http://localhost:3300
 *   node scripts/uk-pages-check.mjs --base=https://goo-fashion.com
 *   node scripts/uk-pages-check.mjs --lang=en --save=DIR  # English text, saved for a diff
 *   node scripts/uk-pages-check.mjs --only=product,outfit
 *
 * The product and outfit pages are the first ones `/browse` links to; the brand
 * page is the first brand on `/brands`. `/brands` itself and `/sitemap-page`
 * are read too (G2-177): their names — brands, outfits, articles — are marked
 * `translate="no"`, while categories and styles are translated. The look builder (G2-112) opens with
 * the first three pieces of `/browse` in its top, bottom and shoes slots; the
 * bag (`/cart`, and the header's bag opened over it) holds three pieces from
 * two stores, put in the browser's storage before the page loads. The AI
 * stylist (G2-114) is opened from the header over the home page and read in
 * both its views — the chat with its greeting and quick replies, and the chat
 * history. In the builder, a colour swatch's tooltip is checked when it names
 * a basic colour ("Чорний"); a store's own colour name ("Eriskay grey
 * melange") is marked `translate="no"` and skipped like any other name — in
 * its `title` and in the swatch's `aria-label` ("Колір: Iron grey", G2-150),
 * where the name is cut out and the words around it still checked; skipped
 * names are listed under the page's line.
 *
 * The signed-in screens (G2-115): /saved with its empty tabs, My looks with
 * two looks put in the browser's storage before the page loads (one with a
 * photo, one a collage of the catalogue's first three pieces) — the cards, the
 * first look's sheet, its share menu, the details editor and the delete
 * question — the welcome wizard walked through its steps (a choice and "Next"
 * on each; the last step asks the server for a picture, and on a stand
 * without keys reads the failure line), and /profile. They need a signed-in
 * visitor, so they are read in full on the stand (`scripts/site-screens/
 * setup.sh`, Clerk stubbed as a signed-in user). On the live site a guest is
 * sent to sign-in or sign-up; the check says where it landed and reads that
 * page instead — its English is listed but not counted: the sign-in forms
 * are not these screens. On /profile the stylist's four questions (G2-116)
 * are opened and walked through their five steps. /login and /register are
 * read as a guest sees them; Clerk's few strings without a translation key
 * ("Secured by", the eye button) are skipped and listed. Exit code 1 when anything English is found (with
 * --lang=uk).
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

// Clerk's own strings that its translations have no key for (G2-116): the
// "Secured by" line under the form with its logo link, and the eye button of
// the password field. Clerk draws them in English whatever the language; they
// are skipped on Clerk's elements (class `cl-…`) and counted in a separate line.
const CLERK_NO_KEY = new Set(["Secured by", "Clerk logo", "Show password", "Hide password"]);
const clerkNoKey = (i) => CLERK_NO_KEY.has(i.raw ?? i.text) && /(^|›\s*)\w+\.cl-/.test(i.where);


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
  // A name, or text marked as written in another language on purpose — the
  // language switch says "English" in English (`lang="en"`, G2-115).
  const noTranslate = (el) => {
    if (el.closest("[translate='no']")) return true;
    const own = el.closest("[lang]:not(html)");
    return !!own && !own.getAttribute("lang").startsWith(document.documentElement.lang || "uk");
  };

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
      const isName = el.getAttribute("translate") === "no";
      // A name's own label ("Колір: Iron grey" on a builder swatch, G2-150):
      // the name is its `title`, so it is cut out like a name in the text, and
      // listed in the output; the words around it are still checked.
      const title = (el.getAttribute("title") || "").trim();
      const ownName = isName && attr === "aria-label" && title.length > 1 && v.includes(title) ? title : "";
      const own = isName && attr !== "aria-label" ? "" : stripNames(ownName ? v.split(ownName).join(" ") : v);
      found.push({ kind: attr, text: own, raw: v.trim(), where: describe(el), name: ownName || (isName && attr === "title" ? v.trim() : "") });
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
  // An e-mail address is not a language: the form's "Приклад: name@example.com" (G2-116).
  text = text.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ");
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
  ["brands", "/brands"],
  ["sitemap", "/sitemap-page"],
  ["brand", null],
  ["product", null],
  ["outfit", null],
  ["builder", null],
  ["cart", "/cart"],
  ["stylist", "/"],
  ["saved", "/saved"],
  ["looks", "/saved?tab=looks"],
  ["welcome", "/welcome"],
  ["profile", "/profile"],
  ["login", "/login"],
  ["register", "/register"],
];

// My looks for the looks tab (G2-115): one with a photo, a description, styles
// and seasons, one a collage. The pieces are the catalogue's first three, so
// their names and prices load as on a real account. The name and description
// are the shopper's own words and marked as names on the page.
const LOOK_IMG = "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&q=90";
const looksFor = (ids) => {
  const slots = ["top", "bottom", "shoes"];
  const pieces = ids.slice(0, 3).map((id, i) => ({ slot: slots[i], productId: id, variantId: null }));
  return [
    { id: "uk-check-look-1", savedAt: "2026-12-10T10:00:00.000Z", name: "Weekend layers", description: "Soft knit over clean denim.",
      pieces, totalPrice: 320, styleKeywords: ["minimal", "casual"], seasons: ["autumn", "winter"], gender: "women",
      generatedImage: LOOK_IMG, generatedStyle: "flatlay" },
    { id: "uk-check-look-2", savedAt: "2026-12-09T10:00:00.000Z", pieces, totalPrice: 320, styleKeywords: [] },
  ];
};

// The bag for the /cart page (G2-112): three pieces, two of them from one
// store, so the page shows the buy step with "1 of 2" and a next store. Names
// and stores are data and marked as names on the page; only the words around
// them are checked.
const BAG_IMG = "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=90";
const bagStore = (name, url) => ({ name, url, price: 45, currency: "USD", isOfficial: false });
const BAG = [
  { id: "uk-check-1", name: "Dri-Fit Tee", brand: "Nike", color: "Black", imageUrl: BAG_IMG, price: 45, currency: "USD",
    retailerUrl: "https://www.solebox.com/tee-black", retailers: [bagStore("Solebox", "https://www.solebox.com/tee-black")] },
  { id: "uk-check-2", name: "Logo Hoodie", brand: "Cold Culture", color: "Grey", imageUrl: BAG_IMG, price: 1250, currency: "USD",
    retailerUrl: "https://coldculture.com/logo-hoodie",
    retailers: [bagStore("Cold Culture", "https://coldculture.com/logo-hoodie"), bagStore("Solebox", "https://www.solebox.com/logo-hoodie")] },
  { id: "uk-check-3", name: "Dri-Fit Tee", brand: "Nike", color: "White", imageUrl: BAG_IMG, price: 45, currency: "USD",
    retailerUrl: "https://www.solebox.com/tee-white", retailers: [bagStore("Solebox", "https://www.solebox.com/tee-white")] },
];

const browser = await pw.chromium.launch(executablePath ? { executablePath } : {});
let failures = 0;
const redirectsSeen = new Set();
const saved = {};
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const probe = await ctx.newPage();
  const productHref = await firstHref(probe, "/browse", "a[href^='/product/']");
  const outfitHref = await firstHref(probe, "/browse?view=outfits", "a[href^='/outfit/']");
  const brandHref = await firstHref(probe, "/brands", "a[href^='/brands/']");
  // Three pieces for the builder's slots, from the catalogue's first cards.
  await probe.goto(`${BASE}/browse`, { waitUntil: "domcontentloaded" });
  await probe.waitForSelector("a[href^='/product/']", { timeout: 30000 }).catch(() => {});
  const pieceIds = await probe.$$eval("a[href^='/product/']", (as) => [...new Set(as.map((a) =>
    (a.getAttribute("href") || "").replace(/^\/product\//, "").split(/[?#/]/)[0]).filter(Boolean))].slice(0, 3)).catch(() => []);
  await probe.close();
  await ctx.close();
  const urls = Object.fromEntries(PAGES.map(([k, u]) => [k, u]));
  urls.product = productHref;
  urls.outfit = outfitHref;
  urls.brand = brandHref;
  urls.builder = pieceIds.length
    ? `/builder?${["top", "bottom", "shoes"].slice(0, pieceIds.length).map((slot, i) => `${slot}=${pieceIds[i]}`).join("&")}`
    : null;

  for (const width of [390, 1280]) {
    const context = await browser.newContext({
      viewport: { width, height: width < 768 ? 844 : 900 },
      isMobile: width < 768,
      hasTouch: width < 768,
    });
    await context.addInitScript(([lang, bag, looks]) => {
      try {
        localStorage.setItem("goo-lang", lang);
        localStorage.setItem("goo-cookie-consent", "essential");
        localStorage.setItem("goo-cart", JSON.stringify(bag));
        localStorage.setItem("goo-saved-outfits", JSON.stringify(looks));
      } catch {}
    }, [LANG, BAG, looksFor(pieceIds)]);
    // The bag's stores are not visited; their photos are stood in for.
    await context.route(/images\.unsplash\.com/, (r) => r.fulfill({ status: 200, contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#c9c3b8"/></svg>' }));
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
      // A signed-in screen opened by a guest (the live site): say where it went.
      const landed = new URL(page.url());
      const redirected = landed.pathname !== new URL(`${BASE}${url}`).pathname;
      if (redirected) console.log(`  ${key} ${width}px: guest sent to ${landed.pathname} — read, not counted (sign-in is not this screen)`);
      const readOpen = async (where) => {
        await page.waitForTimeout(600);
        const more = await page.evaluate(collect);
        items = items.concat(more.map((i) => ({ ...i, where: `${where} › ${i.where}` })));
      };
      // My looks (G2-115): the first look's sheet, its share menu, the editor, the delete question.
      if (key === "looks" && !redirected) {
        const card = page.locator("[data-look-card]:visible").first();
        if (await card.count()) {
          await card.click();
          await readOpen("look sheet");
          const share = page.locator("[data-look-share]:visible").first();
          if (await share.count()) {
            await share.click();
            await readOpen("share menu");
            // The menu's own backdrop closes it and leaves the sheet open.
            await page.mouse.click(5, 5).catch(() => {});
            await page.waitForTimeout(300);
          }
          const edit = page.locator("[data-look-edit]:visible").first();
          if (await edit.count()) {
            await edit.evaluate((b) => b.click()).catch(() => {});
            await readOpen("look editor");
            await page.keyboard.press("Escape").catch(() => {});
            await page.mouse.click(5, 5).catch(() => {});
          }
          // The editor closes on its own backdrop; reopen the sheet if it went with it.
          if (!(await page.locator("[data-look-delete]:visible").count())) {
            await page.locator("[data-look-card]:visible").first().click().catch(() => {});
            await page.waitForTimeout(500);
          }
          const del = page.locator("[data-look-delete]:visible").first();
          if (await del.count()) {
            await page.waitForTimeout(400);
            await del.evaluate((b) => b.click()).catch(() => {});
            await readOpen("delete question");
          }
        } else {
          items.push({ kind: "check", text: "no look cards", raw: "no look cards", where: "my looks" });
        }
      }
      // The welcome wizard (G2-115): a choice and "Next" on each step, reading every one.
      // The stylist's four questions (G2-116), opened from the profile: each of
      // the five steps read, a first choice made where "Next" needs one.
      if (key === "profile" && !redirected) {
        const ask = page.locator("[data-stylist-questions]:visible").first();
        if (await ask.count()) {
          await ask.evaluate((b) => b.click());
          await readOpen("four questions 1");
          for (let step = 2; step <= 5; step++) {
            const choice = page.locator("[role='dialog'] [data-pq-choice]:visible").first();
            // A click from the page: the cookie banner covers the phone sheet's chips.
            if (await choice.count()) await choice.evaluate((b) => b.click());
            await page.waitForTimeout(200);
            await readOpen(`four questions ${step - 1} chosen`);
            const next = page.locator("[role='dialog'] [data-pq-next]:visible").first();
            if (!(await next.count())) break;
            await next.evaluate((b) => b.click());
            await readOpen(`four questions ${step}`);
          }
          await page.keyboard.press("Escape").catch(() => {});
        }
      }
      if (key === "welcome" && !redirected) {
        for (let step = 1; step <= 4; step++) {
          const nextButton = page.locator("[data-welcome-next]:visible").first();
          if (!(await nextButton.count())) break;
          await page.waitForSelector("main button[aria-pressed]", { timeout: 20000 }).catch(() => {});
          // Step 3 has two lists (bottom, shoes) behind tabs: pick in each.
          const tabs = page.locator("main [role='tab']:visible");
          const lists = Math.max(1, await tabs.count());
          for (let i = 0; i < lists; i++) {
            if (await tabs.count()) { await tabs.nth(i).evaluate((b) => b.click()); await page.waitForTimeout(300); }
            const choice = page.locator("main button[aria-pressed='false']:visible").first();
            // Clicked in the page: the cookie banner may sit over the button on a stand.
            if (await nextButton.isDisabled() || step === 1) await choice.evaluate((b) => b.click()).catch(() => {});
            await page.waitForTimeout(400);
          }
          if (await nextButton.isDisabled()) {
            items.push({ kind: "check", text: `step ${step}: Next stays disabled`, raw: `step ${step}: Next stays disabled`, where: "welcome" });
            break;
          }
          await nextButton.evaluate((b) => b.click());
          await page.waitForTimeout(1200);
          await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
          await readOpen(`step ${step + 1}`);
        }
      }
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
      // The builder's filters: the side panel at 1280, the sheet on a phone.
      if (key === "builder") {
        const button = page.locator("[data-builder-filters]:visible").first();
        if (await button.count()) {
          await button.click().catch(() => {});
          await page.waitForTimeout(700);
          const panel = await page.evaluate(collect);
          items = items.concat(panel.map((i) => ({ ...i, where: `filters › ${i.where}` })));
          await page.keyboard.press("Escape").catch(() => {});
        }
      }
      // The header's bag, opened over /cart: the drawer at 1280, the sheet on a phone.
      if (key === "cart") {
        const bag = page.locator("[data-bag-button]:visible").first();
        if (await bag.count()) {
          await bag.click();
          await page.waitForTimeout(700);
          const sheet = await page.evaluate(() => {
            const d = [...document.querySelectorAll("[role='dialog']")].filter((el) => el.getClientRects().length);
            return d.length;
          });
          if (sheet) {
            const panel = await page.evaluate(collect);
            items = items.concat(panel.map((i) => ({ ...i, where: `bag › ${i.where}` })));
          }
          await page.keyboard.press("Escape").catch(() => {});
        }
      }
      // The AI stylist, opened from the header (G2-114): the chat, then its history.
      if (key === "stylist") {
        const open = page.locator("header button[aria-label='AI-стиліст: відкрити']:visible, header button[aria-label='Open AI Stylist']:visible").first();
        if (await open.count()) {
          await open.click();
          await page.waitForSelector("[role='dialog'] input", { timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(500);
          const chat = await page.evaluate(collect);
          items = items.concat(chat.map((i) => ({ ...i, where: `stylist › ${i.where}` })));
          const history = page.locator("[role='dialog'] button[aria-label='Історія чатів'], [role='dialog'] button[aria-label='Chat history']").first();
          if (await history.count()) {
            await history.click();
            await page.waitForTimeout(1500);
            const past = await page.evaluate(collect);
            items = items.concat(past.map((i) => ({ ...i, where: `stylist history › ${i.where}` })));
          }
        } else {
          items.push({ kind: "check", text: "stylist button not found", raw: "stylist button not found", where: "header" });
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
      const clerkSkipped = new Set();
      const namesSkipped = new Set();
      for (const i of items) {
        if (clerkNoKey(i)) { clerkSkipped.add(i.raw ?? i.text); continue; }
        if (i.name && englishWords(i.name).length) namesSkipped.add(i.name);
        const words = englishWords(i.text);
        const num = englishNumber(i.text);
        if (!words.length && !num) continue;
        const line = `${i.kind}: "${(i.raw ?? i.text).slice(0, 90)}"${words.length ? ` [${words.slice(0, 4).join(" ")}]` : " [1,000]"}  (${i.where})`;
        if (seen.has(line)) continue;
        seen.add(line);
        bad.push(line);
      }
      // A guest sent to sign-in: what is English there is listed, once per page, and not counted.
      if (redirected) {
        const seenKey = `${landed.pathname} ${width}`;
        if (!redirectsSeen.has(seenKey)) {
          redirectsSeen.add(seenKey);
          console.log(`  ${landed.pathname} ${width}px — ${bad.length} English (not counted)`);
          for (const b of bad) console.log(`    ${b}`);
        }
        continue;
      }
      console.log(`${bad.length ? "✗" : "✓"} ${label}${bad.length ? ` — ${bad.length}` : ""}`);
      if (clerkSkipped.size) console.log(`    Clerk, no translation key (skipped): ${[...clerkSkipped].join(", ")}`);
      if (namesSkipped.size) console.log(`    Store names in title/aria-label, translate="no" (skipped): ${[...namesSkipped].slice(0, 8).join(", ")}${namesSkipped.size > 8 ? ` +${namesSkipped.size - 8}` : ""}`);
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
