#!/usr/bin/env node
/**
 * Outfit pages in search (G2-46): does every outfit and outfit-style address
 * in the outfits sitemap answer 200 with what a search result needs?
 *
 *   node scripts/outfits-seo-check.mjs https://goo-fashion.com [--limit=N] [--verbose]
 *
 * Reads /sitemap/outfits.xml, opens each address and checks: 200, no noindex,
 * a canonical pointing at itself, a <title>, a meta description, one <h1>,
 * JSON-LD of the right kind (an ItemList for /outfit/<id>, a CollectionPage or
 * ItemList for /outfits/<style>), and the links between them: an outfit page
 * links to at least one /outfits/<style> page and to its pieces (/product/…);
 * a style page links to its outfits (/outfit/…). Across all pages: no two
 * share a <title> or a description. Exit 1 on any failure.
 */
const args = process.argv.slice(2);
const base = args.find((a) => !a.startsWith("--"));
if (!base) {
  console.error("usage: outfits-seo-check.mjs <site> [--limit=N] [--verbose]");
  process.exit(2);
}
const limit = Number(args.find((a) => a.startsWith("--limit="))?.slice(8) ?? 0);
const verbose = args.includes("--verbose");

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

async function get(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { redirect: "manual", headers: { "user-agent": "goo-outfits-seo-check" } });
      return { status: res.status, robots: res.headers.get("x-robots-tag") ?? "", html: await res.text() };
    } catch (e) {
      if (attempt >= 2) return { status: 0, robots: "", html: "", error: String(e) };
    }
  }
}

function meta(html, name) {
  const m =
    html.match(new RegExp(`<meta[^>]*name="${name}"[^>]*content="([^"]*)"`, "i")) ??
    html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*name="${name}"`, "i"));
  return m ? decode(m[1]) : "";
}

function jsonLdTypes(html) {
  const types = [];
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      for (const d of [JSON.parse(json)].flat()) if (d?.["@type"]) types.push(d["@type"]);
    } catch {
      types.push("(broken)");
    }
  }
  return types;
}

const sitemap = await get(new URL("/sitemap/outfits.xml", base));
if (sitemap.status !== 200) {
  console.error(`/sitemap/outfits.xml answered ${sitemap.status}`);
  process.exit(1);
}
let urls = [...sitemap.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
const outfitCount = urls.filter((u) => new URL(u).pathname.startsWith("/outfit/")).length;
const styleCount = urls.filter((u) => new URL(u).pathname.startsWith("/outfits/")).length;
console.log(`sitemap: ${urls.length} addresses — ${outfitCount} outfits, ${styleCount} style pages`);
if (limit) urls = urls.slice(0, limit);

const titles = new Map();
const descriptions = new Map();
let failed = 0;

for (const url of urls) {
  // Same host as the site being checked (the sitemap names the production host).
  const path = new URL(url).pathname;
  const page = await get(new URL(path, base));
  const problems = [];
  const isOutfit = path.startsWith("/outfit/");
  if (page.status !== 200) problems.push(`status ${page.status}${page.error ? ` (${page.error})` : ""}`);
  const html = page.html;
  if (page.status === 200) {
    const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "").trim();
    const description = meta(html, "description");
    const robots = `${meta(html, "robots")} ${page.robots}`;
    const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/)?.[1];
    const h1 = html.match(/<h1[\s>]/g)?.length ?? 0;
    const types = jsonLdTypes(html);

    if (!title) problems.push("no <title>");
    else (titles.get(title) ?? titles.set(title, []).get(title)).push(path);
    if (!description) problems.push("no description");
    else (descriptions.get(description) ?? descriptions.set(description, []).get(description)).push(path);
    if (/noindex/i.test(robots)) problems.push("noindex (listed in the sitemap)");
    if (!canonical) problems.push("no canonical");
    else if (new URL(decode(canonical)).pathname !== path) problems.push(`canonical → ${canonical}`);
    if (h1 !== 1) problems.push(`${h1} <h1>`);
    if (!types.includes("ItemList") && !types.includes("CollectionPage")) problems.push(`JSON-LD: ${types.join(", ") || "none"}`);
    if (!types.includes("BreadcrumbList")) problems.push("no BreadcrumbList");
    if (isOutfit) {
      if (!/href="\/outfits\/[a-z-]+"/.test(html)) problems.push("no link to a style page");
      if (!/href="\/product\/[^"]+"/.test(html)) problems.push("no link to a piece");
      if (!/<meta[^>]*property="og:image"/.test(html)) problems.push("no og:image");
    } else if (!/href="\/outfit\/[^"]+"/.test(html)) problems.push("no link to an outfit");

    if (verbose || problems.length) console.log(`${problems.length ? "FAIL" : "ok  "} ${path}  «${title}»  ${problems.join("; ")}`);
  } else {
    console.log(`FAIL ${path}  ${problems.join("; ")}`);
  }
  if (problems.length) failed++;
}

for (const [what, map] of [
  ["title", titles],
  ["description", descriptions],
]) {
  for (const [text, paths] of map) {
    if (paths.length > 1) {
      failed++;
      console.log(`FAIL same ${what} on ${paths.length} pages: «${text.slice(0, 80)}» — ${paths.join(", ")}`);
    }
  }
}

console.log(`${urls.length} checked, ${failed} problem${failed === 1 ? "" : "s"}`);
process.exit(failed ? 1 : 0);
