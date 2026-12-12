#!/usr/bin/env node
/**
 * Link-card images (G2-130): does every page give Facebook, X and LinkedIn an
 * og:image and twitter:image they can show?
 *
 *   node scripts/og-image-check.mjs https://goo-fashion.com [--sample=40] [path…]
 *
 * With no paths it checks the nine pages that gave AVIF on 12.12 plus a random
 * sample of pages from the sitemap (`--sample=N`, default 40; 0 for none).
 * For each page it reads og:image and twitter:image, fetches each the way a
 * crawler does (Accept: *\/*) and checks: 200, a JPEG, PNG, WebP or GIF (never
 * AVIF), at least 600 px wide. One line per page; exit 1 on any failure.
 */
import sharp from "sharp";

const args = process.argv.slice(2);
const base = args.find((a) => !a.startsWith("--"));
if (!base) {
  console.error("usage: og-image-check.mjs <site> [--sample=N] [path…]");
  process.exit(2);
}
const sample = Number(args.find((a) => a.startsWith("--sample="))?.slice(9) ?? 40);
const given = args.filter((a) => !a.startsWith("--") && a !== base);

// The pages that gave an .avif og:image in pass 10 (12.12).
const KNOWN = [
  "/blog/winter-streetwear-outfits",
  "/c/bottoms",
  "/c/outerwear",
  "/c/accessories",
  "/c/tops/hoodies",
  "/c/bottoms/jeans",
  "/brands/billionaire-boys-club",
  "/brands/sunflower",
  "/product/ec5b5084-f956-476b-a97e-de7a2fe8beb0",
];
const SHOWN = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MIN_WIDTH = 600;

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'");

async function text(url) {
  const res = await fetch(url);
  return { status: res.status, body: res.status === 200 ? await res.text() : "" };
}

/** Page paths from the sitemap index and its parts, on `base`. */
async function sitemapPaths() {
  const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1].trim()));
  const index = await text(new URL("/sitemap-index.xml", base));
  const parts = locs(index.body);
  const all = [];
  for (const part of parts) {
    const { body } = await text(new URL(new URL(part).pathname, base));
    all.push(...locs(body).map((u) => new URL(u).pathname + new URL(u).search));
  }
  return all;
}

function pick(list, n) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function metaContent(html, attr, name) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/g)) {
    if (new RegExp(`\\b${attr}="${name}"`).test(tag)) {
      const m = tag.match(/\bcontent="([^"]*)"/);
      if (m) return decode(m[1]);
    }
  }
  return null;
}

const imageCache = new Map();
async function checkImage(url) {
  if (imageCache.has(url)) return imageCache.get(url);
  const result = (async () => {
    const res = await fetch(url, { headers: { Accept: "*/*" } });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (res.status !== 200) return `${res.status}`;
    if (!SHOWN.has(type)) return `type ${type || "?"}`;
    const { width } = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    if (!width || width < MIN_WIDTH) return `${width ?? "?"} px wide`;
    return null;
  })().catch((e) => `fetch failed: ${e.message}`);
  imageCache.set(url, result);
  return result;
}

const paths = given.length ? given : [...KNOWN, ...(sample > 0 ? pick(await sitemapPaths(), sample) : [])];
let failed = 0;
for (const path of paths) {
  const page = await text(new URL(path, base));
  if (page.status !== 200) {
    console.log(`SKIP ${path}: page ${page.status}`);
    continue;
  }
  const og = metaContent(page.body, "property", "og:image");
  const tw = metaContent(page.body, "name", "twitter:image");
  const problems = [];
  if (!og) problems.push("no og:image");
  for (const [label, url] of [["og", og], ["twitter", tw]]) {
    if (!url) continue;
    if (/\.avif(\?|$)/i.test(url)) problems.push(`${label}: .avif address`);
    const why = await checkImage(new URL(url, base).href);
    if (why) problems.push(`${label}: ${why}`);
  }
  if (problems.length) failed++;
  console.log(`${problems.length ? "FAIL" : "ok  "} ${path}${problems.length ? ` — ${problems.join("; ")}` : ""}`);
}
console.log(`\n${paths.length} pages, ${failed} failed`);
process.exit(failed ? 1 : 0);
