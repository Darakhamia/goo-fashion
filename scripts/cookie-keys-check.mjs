// The Cookie Policy lists every browser-storage key the site writes (G2-118).
//
//   npm run cookie:check                                  # code only (CI)
//   node scripts/cookie-keys-check.mjs --prod https://goo-fashion.com
//
// 1. Code: every key written with localStorage/sessionStorage.setItem in src/
//    (also through a wrapper such as writeLikes or writeSetting) is named in
//    section 4 of /cookie — in English (page.tsx) and in Ukrainian (uk.tsx) —
//    and every key the page names is still written somewhere. A key built from
//    a template (`goo-likes:${userId}`) is its prefix: `goo-likes:*`; the page
//    writes it as `goo-likes:<account id>`.
// 2. --prod <url>: a guest walks the main pages in Chromium and every key that
//    lands in localStorage, sessionStorage or a first-party cookie must be on
//    the list, or start with a cookie name section 2 gives (Clerk, Cloudflare
//    on Clerk's sign-in address, PostHog). Cookies of Clerk's subdomain count.
//
// Exits 1 if any check failed, after printing every result.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(ROOT, "src");

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && detail ? `\n     ${detail}` : ""}`);
  if (!ok) failed++;
};

// ── Files ───────────────────────────────────────────────────────────────────
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}
const files = walk(SRC)
  .filter((f) => !f.startsWith(path.join(SRC, "app/cookie") + path.sep))
  .map((f) => ({ file: path.relative(ROOT, f), text: fs.readFileSync(f, "utf8") }));

// ── 1. Keys the code writes ─────────────────────────────────────────────────
/** A string or template literal as a key: `a${x}b` → "a*" (the fixed prefix). */
function literalKey(src) {
  src = src.trim();
  let m = src.match(/^(["'])([^"'`]*)\1$/);
  if (m) return m[2];
  m = src.match(/^`([^`$]*)(\$\{[\s\S]*)?`$/);
  if (m) return m[2] ? `${m[1]}*` : m[1];
  return null;
}

/** name → keys, from `const NAME = "…"`, `const f = (…) => \`…\``, `const K = { a: "…", b: "…" }`. */
function constants(text) {
  const map = new Map();
  for (const m of text.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*([^;\n]+)/g)) {
    const [, name, rhs] = m;
    let key = literalKey(rhs.replace(/\s+as\s+const$/, ""));
    if (key == null) {
      const arrow = rhs.match(/=>\s*(`[^`]*`|"[^"]*"|'[^']*')\s*;?\s*$/);
      if (arrow) key = literalKey(arrow[1]);
    }
    if (key != null) { map.set(name, [key]); continue; }
    if (/^(Record<[^>]+>\s*=\s*)?\{/.test(rhs.trim()) || rhs.trim() === "{") {
      // Object of keys: read the block up to the closing brace.
      const start = m.index + m[0].indexOf("{");
      const end = text.indexOf("}", start);
      const vals = [...text.slice(start, end).matchAll(/:\s*(["'])([^"']+)\1/g)].map((v) => v[2]);
      if (vals.length) map.set(name, vals);
    }
  }
  return map;
}

const local = new Map(files.map((f) => [f.file, constants(f.text)]));
/** Exported constants are also found by name in the files that import them. */
const global = new Map();
for (const f of files) {
  for (const m of f.text.matchAll(/export\s+const\s+([A-Za-z_$][\w$]*)/g)) {
    const v = local.get(f.file).get(m[1]);
    if (v) global.set(m[1], v);
  }
}

/** The keys an argument expression stands for, or null when it cannot be told. */
function resolve(arg, file) {
  arg = arg.trim();
  // `cond ? a : b` — both branches.
  const tern = arg.match(/^[^?]+\?([^:]+):(.+)$/);
  if (tern) {
    const a = resolve(tern[1], file), b = resolve(tern[2], file);
    return a && b ? [...a, ...b] : null;
  }
  const lit = literalKey(arg);
  if (lit != null) return [lit];
  const id = arg.match(/^([A-Za-z_$][\w$]*)(?:\(.*\)|\[.*\])?$/);
  if (!id) return null;
  return local.get(file).get(id[1]) ?? global.get(id[1]) ?? null;
}

/** The first argument of each call to `fn` in text: `fn(<arg>, …)`. */
function firstArgs(text, callee) {
  const out = [];
  const re = new RegExp(`${callee.replace(/\./g, "\\.")}\\(`, "g");
  for (const m of text.matchAll(re)) {
    let depth = 0, i = m.index + m[0].length, arg = "";
    for (; i < text.length; i++) {
      const c = text[i];
      if ("([{".includes(c)) depth++;
      if (")]}".includes(c)) { if (depth === 0) break; depth--; }
      if (c === "," && depth === 0) break;
      arg += c;
    }
    out.push({ arg, line: text.slice(0, m.index).split("\n").length });
  }
  return out;
}

const written = new Map(); // key → "file:line"
const unresolved = [];
const wrappers = new Map(); // function name → the file that defines it
const add = (keys, where) => keys.forEach((k) => written.has(k) || written.set(k, where));

for (const f of files) {
  for (const { arg, line } of firstArgs(f.text, "localStorage.setItem").concat(
    firstArgs(f.text, "sessionStorage.setItem"))) {
    const keys = resolve(arg, f.file);
    if (keys) { add(keys, `${f.file}:${line}`); continue; }
    // A parameter of the function around it: that function is a wrapper.
    const before = f.text.slice(0, f.text.split("\n").slice(0, line - 1).join("\n").length);
    const fn = [...before.matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(\s*([A-Za-z_$][\w$]*)/g)].pop();
    if (fn && fn[2] === arg.trim()) wrappers.set(fn[1], f.file);
    else unresolved.push(`${f.file}:${line} — setItem(${arg.trim()})`);
  }
}
for (const [w, home] of wrappers) {
  const mod = home.replace(/^src\//, "").replace(/\.tsx?$/, "");
  // Only that function: its own file, or a file that imports it from there
  // (a server-side writeSetting of the same name is a different function).
  const usesIt = (f) => f.file === home ||
    new RegExp(`import\\s*\\{[^}]*\\b${w}\\b[^}]*\\}\\s*from\\s*["'][^"']*${mod.split("/").pop()}["']`).test(f.text);
  for (const f of files.filter(usesIt)) {
    for (const { arg, line } of firstArgs(f.text, `${w}`)) {
      if (new RegExp(`function\\s+${w}\\s*\\(`).test(f.text.split("\n")[line - 1] ?? "")) continue;
      const keys = resolve(arg, f.file);
      if (keys) add(keys, `${f.file}:${line}`);
      else unresolved.push(`${f.file}:${line} — ${w}(${arg.trim()})`);
    }
  }
}

check("every storage write names a key this script can read", unresolved.length === 0,
  `name the key with a string or a const, or teach this script: ${unresolved.join("; ")}`);
check("the code writes keys at all (the search works)", written.size >= 15, `found ${written.size}`);

// ── The list on /cookie ─────────────────────────────────────────────────────
/** Cookie names section 2 gives in mono type: Clerk's, Cloudflare's, PostHog's (prefixes). */
const cookieNames = [...fs.readFileSync(path.join(ROOT, "src/app/cookie/page.tsx"), "utf8")
  .matchAll(/font-mono[^"]*">([^<]+)<\/span>/g)].map((m) => m[1].trim());

function listed(rel) {
  const text = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const keys = new Set();
  for (const m of text.matchAll(/<StorageKey\s+name="([^"]+)"/g)) {
    for (const part of m[1].split(" / ")) keys.add(part.trim().replace(/<[^>]*>$/, "*"));
  }
  return keys;
}
const pages = { en: listed("src/app/cookie/page.tsx"), uk: listed("src/app/cookie/uk.tsx") };

const codeKeys = [...written.keys()].sort();
for (const [lang, keys] of Object.entries(pages)) {
  const missing = codeKeys.filter((k) => !keys.has(k));
  check(`/cookie (${lang}) names every key the code writes`, missing.length === 0,
    missing.map((k) => `${k} (${written.get(k)})`).join(", "));
  const stale = [...keys].filter((k) => !written.has(k));
  check(`/cookie (${lang}) names no key the code no longer writes`, stale.length === 0, stale.join(", "));
}
const onlyEn = [...pages.en].filter((k) => !pages.uk.has(k));
const onlyUk = [...pages.uk].filter((k) => !pages.en.has(k));
check("English and Ukrainian lists are the same", onlyEn.length + onlyUk.length === 0,
  `only en: ${onlyEn.join(", ")}; only uk: ${onlyUk.join(", ")}`);

// ── 2. What a guest really gets on prod ─────────────────────────────────────
const prodAt = process.argv.indexOf("--prod");
if (prodAt !== -1) {
  const base = (process.argv[prodAt + 1] ?? "https://goo-fashion.com").replace(/\/$/, "");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const known = (k) =>
    pages.en.has(k) ||
    [...pages.en].some((p) => p.endsWith("*") && k.startsWith(p.slice(0, -1))) ||
    cookieNames.some((n) => k.startsWith(n)); // section 2 names these by prefix
  const seen = new Map(); // key → where
  const paths = ["/", "/browse", "/outfits", "/builder", "/plans", "/cart", "/cookie", "/ai-stylist"];
  for (const p of paths) {
    try {
      await page.goto(base + p, { waitUntil: "networkidle", timeout: 45_000 });
    } catch {
      await page.waitForTimeout(3000);
    }
    // A product page too: open the first product the catalogue links to.
    if (p === "/browse") {
      const href = await page.locator('a[href^="/product/"]').first().getAttribute("href").catch(() => null);
      if (href) { paths.push(href); }
    }
    const store = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    for (const k of store.local) if (!seen.has(k)) seen.set(k, `localStorage on ${p}`);
    for (const k of store.session) if (!seen.has(k)) seen.set(k, `sessionStorage on ${p}`);
  }
  const host = new URL(base).hostname.replace(/^www\./, "");
  for (const c of await ctx.cookies()) {
    if (c.domain.replace(/^\./, "").endsWith(host) && !seen.has(c.name)) seen.set(c.name, `cookie (${c.domain})`);
  }
  await browser.close();
  console.log(`\nprod ${base}: a guest got ${seen.size} keys — ${[...seen.keys()].sort().join(", ")}`);
  const unknown = [...seen].filter(([k]) => !known(k));
  check(`prod: every key a guest gets is on /cookie`, unknown.length === 0,
    unknown.map(([k, w]) => `${k} (${w})`).join(", "));
  check(`prod: the walk saw keys at all`, seen.size > 0);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
