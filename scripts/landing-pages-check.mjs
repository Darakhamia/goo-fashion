#!/usr/bin/env node
/**
 * Landing pages split into pages of 96 (G2-97): do all pages of a brand or
 * category together list every one of its products, each once?
 *
 *   node scripts/landing-pages-check.mjs https://goo.fashion /brands/new-rock /c/outerwear
 *   node scripts/landing-pages-check.mjs https://goo.fashion --all-brands [--min=97]
 *
 * For each landing it walks ?page=1, 2, … by the page's own rel="next" link and
 * reads the products from each page's ItemList markup. It checks: no page has
 * more than 96, no product repeats, the total is the count the page states
 * ("Showing 1–96 of N pieces"; without a pager, what page 1 lists), each page
 * has its own canonical, and the page after the last answers 404.
 * Prints one line per landing and the HTML size of the biggest page; exit 1 on
 * any failure.
 *
 * Fewer listed than stated is a warning, not a failure: the grid leaves out a
 * piece without a working photo while the count includes it (G2-85). A page
 * boundary that loses products would also repeat others — that fails.
 */
const [base, ...rest] = process.argv.slice(2);
if (!base) {
  console.error("usage: landing-pages-check.mjs <site> (<path>… | --all-brands [--min=N])");
  process.exit(2);
}
const MAX = 96;
const min = Number(rest.find((a) => a.startsWith("--min="))?.slice(6) ?? 0);

async function get(path) {
  const res = await fetch(new URL(path, base), { redirect: "manual" });
  return { status: res.status, html: res.status === 200 ? await res.text() : "" };
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");

/** The product URLs of the page's ItemList. */
function itemList(html) {
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let data;
    try {
      data = JSON.parse(json);
    } catch {
      continue;
    }
    for (const d of [data].flat()) {
      const list = d?.mainEntity?.itemListElement;
      if (Array.isArray(list)) return list.map((i) => new URL(i.url).pathname);
    }
  }
  return [];
}

async function check(path) {
  const seen = new Set();
  const problems = [];
  let stated;
  let biggest = 0;
  let n = 1;
  let next = path;
  while (next) {
    const { status, html } = await get(next);
    if (status !== 200) {
      problems.push(`${next}: ${status}`);
      break;
    }
    biggest = Math.max(biggest, Buffer.byteLength(html));
    const items = itemList(html);
    if (items.length > MAX) problems.push(`${next}: ${items.length} products`);
    for (const id of items) {
      if (seen.has(id)) problems.push(`${next}: ${id} twice`);
      seen.add(id);
    }
    const canon = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
    const want = n > 1 ? `${path}?page=${n}` : path;
    // A page kept out of the index has no canonical — that is fine.
    if (canon && decode(new URL(decode(canon)).pathname + new URL(decode(canon)).search) !== want) {
      problems.push(`${next}: canonical ${canon}`);
    }
    const of = html.match(/Showing [\d,]+–[\d,]+ of ([\d,]+) pieces/);
    if (of) stated = Number(of[1].replace(/,/g, ""));
    const link = html.match(/<a[^>]*rel="next"[^>]*href="([^"]*)"|<a[^>]*href="([^"]*)"[^>]*rel="next"/);
    next = link ? decode(link[1] ?? link[2]) : undefined;
    if (next) n += 1;
    if (n > 500) break;
  }
  const total = stated ?? seen.size;
  if (seen.size > total) problems.push(`lists ${seen.size}, states ${total}`);
  const note = seen.size < total ? `  (warn: ${total - seen.size} not in the grid — no photo?)` : "";
  const after = await get(`${path}?page=${n + 1}`);
  if (after.status !== 404) problems.push(`?page=${n + 1}: ${after.status}, not 404`);
  const ok = problems.length === 0;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${path}  ${n} page(s), ${seen.size}/${total} products, biggest page ${(biggest / 1048576).toFixed(2)} MB${note}` +
      (ok ? "" : `\n     ${problems.slice(0, 5).join("\n     ")}`),
  );
  return ok;
}

let paths = rest.filter((a) => !a.startsWith("--"));
if (rest.includes("--all-brands")) {
  const { html } = await get("/brands");
  const found = new Map();
  // The index links each brand with its count: <a href="/brands/x">Name<span>N</span>.
  for (const [, href, tail] of html.matchAll(/href="(\/brands\/[a-z0-9-]+)"[^>]*>([\s\S]{0,400}?)<\/a>/g)) {
    const count = Number(tail.replace(/<[^>]+>/g, " ").match(/(\d[\d,]*)\s*$/)?.[1]?.replace(/,/g, "") ?? 0);
    found.set(href, Math.max(found.get(href) ?? 0, count));
  }
  paths.push(...[...found].filter(([, c]) => c >= min).map(([p]) => p));
}
let failed = 0;
for (const p of paths) if (!(await check(p))) failed += 1;
console.log(`\n${paths.length - failed}/${paths.length} landings complete.`);
process.exit(failed ? 1 : 0);
