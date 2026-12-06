#!/usr/bin/env node
// G2-57: do the answers counted by the database say exactly what the old
// whole-catalogue code said? Saves what a running stand answers, then compares
// two saves.
//
//   node scripts/db-speed/small-answers-compare.mjs --save=/tmp/goo-db-speed/answers-before
//   … rebuild the stand on the new code (setup-app.sh) …
//   node scripts/db-speed/small-answers-compare.mjs --save=/tmp/goo-db-speed/answers-after
//   node scripts/db-speed/small-answers-compare.mjs --diff /tmp/goo-db-speed/answers-before /tmp/goo-db-speed/answers-after
//
// Pages are compared by what a visitor and a search engine get from them:
// title, description, preview image, canonical, robots, every link and the
// visible text — not the markup, whose script names change with every build.
// sitemap.xml is compared as a set of entries (its order was shuffled before).
// The admin answers are compared as JSON values (key order aside), without the AI runs list.
// Run small-answers-edge.sql on the stand first: the seed alone has no rare cases.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const PORT = Number(process.env.DB_SPEED_PORT || 3300);
const BASE = `http://localhost:${PORT}`;
const args = process.argv.slice(2);
const save = args.find((a) => a.startsWith("--save="))?.slice(7);

const JSON_URLS = ["/api/admin/retailer-domains", "/api/categories?counts=1", "/api/admin/ai-outfits?options=1"];

const fileOf = (path) => encodeURIComponent(path) + ".txt";

function pageView(html) {
  const pick = (re) => [...html.matchAll(re)].map((m) => m[1]);
  const metaTags = [...html.matchAll(/<(?:meta|link)\s[^>]*(?:name|property|rel)="(?:description|og:[a-z:]+|twitter:[a-z:]+|robots|canonical)"[^>]*>/g)].map((m) => m[0]);
  const title = pick(/<title>([^<]*)<\/title>/g);
  const links = pick(/href="([^"]*)"/g).filter((h) => !h.startsWith("/_next/"));
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const ld = pick(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g);
  return [`title: ${title.join(" | ")}`, ...metaTags.map((m) => `meta: ${m}`), `ld: ${ld.join("\n")}`, `links: ${links.join(" ")}`, `text: ${text}`].join("\n");
}

function sitemapView(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1].replace(/\s+/g, " ").trim()).sort().join("\n");
}

function jsonView(body, path) {
  const data = JSON.parse(body);
  if (path.startsWith("/api/admin/ai-outfits")) delete data.runs;
  // Key order is not part of the answer: the database writes object keys in its own order.
  const sorted = (v) =>
    Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
  return JSON.stringify(sorted(data), null, 1);
}

async function get(path) {
  const res = await fetch(BASE + path);
  return { status: res.status, body: await res.text() };
}

async function saveAll(dir) {
  mkdirSync(dir, { recursive: true });
  const seen = new Set();
  const queue = ["/brands", "/c/outerwear", "/c/tops", "/c/bottoms", "/c/dresses", "/c/footwear", "/c/accessories"];
  const write = (path, status, view) => writeFileSync(`${dir}/${fileOf(path)}`, `${status}\n${view}\n`);

  for (const path of JSON_URLS) {
    const { status, body } = await get(path);
    write(path, status, status === 200 ? jsonView(body, path) : body);
  }
  const sm = await get("/sitemap.xml");
  write("/sitemap.xml", sm.status, sitemapView(sm.body));
  const sp = await get("/sitemap-page");
  write("/sitemap-page", sp.status, pageView(sp.body));
  for (const m of sm.body.matchAll(/<loc>https?:\/\/[^/]+(\/(?:brands|c)\/[^<]*)<\/loc>/g)) queue.push(m[1]);

  // Every brand and category page, and every page they link to, four at a time.
  while (queue.length) {
    const batch = queue.splice(0, 4).filter((p) => !seen.has(p) && seen.add(p));
    await Promise.all(
      batch.map(async (path) => {
        const { status, body } = await get(path);
        write(path, status, pageView(body));
        for (const m of body.matchAll(/href="(\/(?:brands|c)\/[^"#?]*)"/g)) if (!seen.has(m[1])) queue.push(m[1]);
      }),
    );
  }
  console.log(`saved ${readdirSync(dir).length} answers to ${dir}`);
}

function diff(a, b) {
  const names = new Set([...readdirSync(a), ...readdirSync(b)]);
  let same = 0;
  const different = [];
  for (const name of [...names].sort()) {
    let x = "", y = "";
    try { x = readFileSync(`${a}/${name}`, "utf8"); } catch { x = "(missing)"; }
    try { y = readFileSync(`${b}/${name}`, "utf8"); } catch { y = "(missing)"; }
    if (x === y) { same++; continue; }
    const xl = x.split("\n"), yl = y.split("\n");
    const at = xl.findIndex((l, i) => l !== yl[i]);
    different.push({ path: decodeURIComponent(name.replace(/\.txt$/, "")), line: at, before: (xl[at] ?? "").slice(0, 400), after: (yl[at] ?? "").slice(0, 400) });
  }
  console.log(`${same} answers the same, ${different.length} different`);
  for (const d of different) console.log(`\n${d.path} (line ${d.line})\n  before: ${d.before}\n  after:  ${d.after}`);
  process.exitCode = different.length ? 1 : 0;
}

if (save) await saveAll(save);
else if (args[0] === "--diff") diff(args[1], args[2]);
else console.log("usage: --save=DIR | --diff DIR_A DIR_B");
