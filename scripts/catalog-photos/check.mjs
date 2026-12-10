#!/usr/bin/env node
/**
 * Counts product tiles without a photo on a catalogue page (G2-85).
 *
 *   node scripts/catalog-photos/check.mjs [url ...]
 *   default url: https://goo-fashion.com/c/tops
 *
 * Scrolls the page to the end so every lazy photo loads, waits, then counts
 * tiles whose photo did not load (an <img> with no pixels) and tiles showing
 * the "no photo" placeholder. Exit code 1 when any page has a blank tile.
 * Uses the Playwright preinstalled in cloud sessions (require('playwright')).
 */
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");

async function checkPage(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const failed = new Set();
  page.on("response", (r) => {
    if (r.status() >= 400 && r.request().resourceType() === "image") failed.add(`${r.status()} ${r.url().slice(0, 160)}`);
  });
  await page.goto(url, { waitUntil: "networkidle", timeout: 120_000 });
  let last = -1;
  for (let i = 0; i < 200; i++) {
    await page.mouse.wheel(0, 1600);
    await page.waitForTimeout(200);
    const h = await page.evaluate(() => document.body.scrollHeight);
    const y = await page.evaluate(() => window.scrollY + window.innerHeight);
    if (y >= h - 10 && h === last) break;
    last = h;
  }
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => {
    // A tile is the link that holds the card's photo box.
    const tiles = [...document.querySelectorAll('a[href^="/product/"]')].filter((a) => a.querySelector(".aspect-\\[4\\/5\\], img, [role=img]"));
    const blank = [];
    const placeholder = [];
    for (const a of tiles) {
      const imgs = [...a.querySelectorAll("img")];
      const shown = imgs.some((img) => img.complete && img.naturalWidth > 0);
      const pending = imgs.some((img) => !img.complete);
      if (a.querySelector("span[role=img]")) placeholder.push(a.getAttribute("href"));
      else if (!shown && !pending) blank.push(a.getAttribute("href"));
    }
    return { tiles: tiles.length, blank, placeholder };
  });
  await page.close();
  return { url, ...r, failedImages: [...failed] };
}

(async () => {
  const urls = process.argv.slice(2);
  if (urls.length === 0) urls.push("https://goo-fashion.com/c/tops");
  const browser = await chromium.launch();
  let bad = 0;
  for (const url of urls) {
    const r = await checkPage(browser, url);
    const without = r.blank.length + r.placeholder.length;
    bad += without;
    console.log(`${url}\n  tiles: ${r.tiles}  without photo: ${without} (blank ${r.blank.length}, placeholder ${r.placeholder.length})  failed image requests: ${r.failedImages.length}`);
    for (const h of [...r.blank, ...r.placeholder].slice(0, 20)) console.log(`    ${h}`);
    for (const f of r.failedImages.slice(0, 10)) console.log(`    ${f}`);
  }
  await browser.close();
  process.exit(bad > 0 ? 1 : 0);
})();
