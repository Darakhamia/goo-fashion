// Opens every admin screen and public page on the db-speed stand and writes
// down what each one costs (G2-03): API requests the browser sent, database
// queries and Clerk calls the server made for them, bytes, time.
//
//   NODE_PATH=/tmp/goo-db-speed/pw/node_modules node scripts/db-speed/measure.mjs \
//     [--only=users,browse] [--out=/tmp/goo-db-speed/report.json] [--replay]
//
// --replay: after a page, each GET /api/… it sent is requested again on its
// own, so queries are counted per endpoint, not only per page.
// --no-prefetch: links the page prefetches are not loaded, so a page's numbers
// are its own (the speed check, G2-15, runs with it).
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const BASE = process.env.DB_SPEED_URL || "http://localhost:3300";
const PROXY = process.env.DB_SPEED_PROXY_URL || "http://localhost:3302";
const OUT = args.out || "/tmp/goo-db-speed/report.json";

const ADMIN = [
  ["dashboard", ""], ["products", "/products"], ["product-editor", "/products/p-000123"], ["outfits", "/outfits"],
  ["brands", "/brands"], ["retailers", "/retailers"],
  ["categories", "/categories"], ["blog", "/blog"],
  ["parser", "/parser"], ["parser-collect", "/parser/collect"], ["users", "/users"], ["waitlist", "/waitlist"],
  ["email", "/email"], ["analytics", "/analytics"], ["subscriptions", "/subscriptions"], ["activity", "/activity"],
  ["settings", "/settings"], ["prompts", "/prompts"],
].map(([name, path]) => ({ name: `admin:${name}`, url: `/goo-studio${path}` }));
const SITE = [
  ["home", "/"], ["browse", "/browse"], ["browse-outfits", "/browse?view=outfits"], ["product", "/product/p-000123"],
  ["outfit", "/outfit/o-0001"], ["outfits-style", "/outfits/streetwear"], ["builder", "/builder"], ["cart", "/cart"],
  ["saved", "/saved"], ["profile", "/profile"], ["plans", "/plans"], ["subscribe", "/subscribe"], ["blog", "/blog"],
  ["article", "/blog/post-1"], ["brands", "/brands"], ["brand", "/brands/brand-1"], ["category", "/c/outerwear"],
  ["subcategory", "/c/tops/hoodies"], ["look", "/look/look-1"], ["sitemap.xml", "/sitemap.xml"],
].map(([name, url]) => ({ name: `site:${name}`, url }));
const only = typeof args.only === "string" ? args.only.split(",") : null;
const pages = [...ADMIN, ...SITE].filter((p) => !only || only.includes(p.name.split(":")[1]) || only.includes(p.name));

const mark = async () => (await (await fetch(`${PROXY}/__log?since=999999999`)).json()).next;
const since = async (n) => (await (await fetch(`${PROXY}/__log?since=${n}`)).json()).entries;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Waits until the server has stopped sending queries for a second.
async function settled(from) {
  let last = -1;
  for (let i = 0; i < 90; i++) {
    const n = (await since(from)).length;
    if (n === last) return;
    last = n;
    await sleep(1000);
  }
}
const sum = (entries) => ({
  db: entries.filter((e) => e.kind === "db").length,
  dbBytes: entries.filter((e) => e.kind === "db").reduce((a, e) => a + e.bytes, 0),
  dbMs: entries.filter((e) => e.kind === "db").reduce((a, e) => a + e.ms, 0),
  maxConcurrent: Math.max(0, ...entries.filter((e) => e.kind === "db").map((e) => e.concurrent)),
  clerk: entries.filter((e) => e.kind === "clerk").length,
  queries: entries.map((e) => ({ kind: e.kind, method: e.method, path: e.path.slice(0, 300), ms: e.ms, bytes: e.bytes, status: e.status, range: e.range || undefined })),
});

// CHROMIUM_PATH, else the cloud container's Chromium, else playwright's own (CI).
const chromiumPath = process.env.CHROMIUM_PATH || (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const browser = await chromium.launch({ executablePath: chromiumPath, args: ["--no-sandbox"] });
const report = [];
for (const pg of pages) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  // Nothing leaves the stand: product photos and third parties are answered empty.
  await page.route((u) => !u.href.startsWith(BASE), (r) => r.fulfill({ status: 200, body: "" }));
  if (args["no-prefetch"]) {
    await page.route((u) => u.href.startsWith(BASE), (r) =>
      r.request().headers()["next-router-prefetch"] ? r.fulfill({ status: 204, body: "" }) : r.continue());
  }
  const api = [];
  page.on("requestfinished", async (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/")) return;
    const res = await req.response();
    const t = req.timing();
    let bytes = 0;
    try { bytes = (await res.body()).length; } catch {}
    api.push({ method: req.method(), url: u.pathname + u.search, status: res.status(), ms: Math.round(t.responseEnd), bytes });
  });
  const from = await mark();
  const started = Date.now();
  let error = null;
  let status = 0;
  try {
    status = (await page.goto(BASE + pg.url, { waitUntil: "networkidle", timeout: 120_000 }))?.status() ?? 0;
  } catch (e) { error = String(e).slice(0, 200); }
  const idleMs = Date.now() - started;
  await settled(from);
  const html = await page.evaluate(() => performance.getEntriesByType("navigation")[0]?.transferSize ?? 0).catch(() => 0);
  const entry = { ...pg, status, idleMs, htmlBytes: html, error, api, apiBytes: api.reduce((a, r) => a + r.bytes, 0), ...sum(await since(from)) };
  await ctx.close();

  if (args.replay) {
    entry.endpoints = [];
    for (const url of [...new Set(api.filter((r) => r.method === "GET").map((r) => r.url))]) {
      const f = await mark();
      const t = Date.now();
      const res = await fetch(BASE + url);
      const bytes = (await res.arrayBuffer()).byteLength;
      const ms = Date.now() - t;
      await sleep(150);
      const s = sum(await since(f));
      entry.endpoints.push({ url, status: res.status, ms, bytes, db: s.db, dbBytes: s.dbBytes, maxConcurrent: s.maxConcurrent, clerk: s.clerk, queries: s.queries });
    }
  }
  report.push(entry);
  console.log(`${pg.name.padEnd(24)} api ${String(api.length).padStart(3)}  db ${String(entry.db).padStart(3)}  clerk ${String(entry.clerk).padStart(2)}  ` +
    `db ${(entry.dbBytes / 1e6).toFixed(1).padStart(6)} MB  to browser ${(entry.apiBytes / 1e6).toFixed(1).padStart(6)} MB  idle ${String(idleMs).padStart(6)} ms${error ? "  ! " + error : ""}`);
}
await browser.close();
fs.writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(`\n${OUT}`);
