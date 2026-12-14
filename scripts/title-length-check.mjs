// Page titles 30–65 characters as shown (G2-131):
//
//   npm run title:check                                  — the rule, on real cases
//   npm run title:check -- https://goo-fashion.com       — and every page of the site
//
// Without a site: `landingTitle` (src/lib/seo.ts) on the titles the pass of
// 12.12 found too long or too short on prod, the same way landing.ts builds
// them, and the fixed titles of the service pages read from their files.
// With a site: every brand, category and service page in its sitemap — the
// `<title>` as served, 30–65 characters, no two the same. Exit 1 on a failure.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { landingTitle, shownTitleLength, PAGE_TITLE_MAX, PAGE_TITLE_MIN } = await import(path.join(ROOT, "src/lib/seo.ts"));

let failed = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra}`);
  if (!ok) failed++;
};
const inRange = (n) => n >= PAGE_TITLE_MIN && n <= PAGE_TITLE_MAX;
const amp = (names) => names.join(", ").replace(/, ([^,]*)$/, " & $1");
const MORE = [" — Compare Prices"];

// ── Categories: "X from A, B & C", fewer brands first (prod 12.12) ──────────
const CATEGORIES = [
  ["Scarf/Shawl", ["Burberry", "COLD CULTURE", "Enfants Riches Déprimés"]],
  ["Neckwear", ["Burberry", "COLD CULTURE", "Enfants Riches Déprimés"]],
  ["Jeans", ["Purple Brand", "Racer Worldwide®", "Polo Ralph Lauren"]],
  ["Bomber Jackets", ["TOM FORD", "Racer Worldwide®", "COLD CULTURE"]],
  ["Knitwear", ["Polo Ralph Lauren", "COLD CULTURE", "Ralph Lauren"]],
  ["Hoodies", ["COLD CULTURE", "Hellstar", "Fear Of God Essentials"]],
  ["Polo Shirts", ["COLD CULTURE", "Polo Ralph Lauren", "Burberry"]],
  ["Sweatshirts", ["Polo Ralph Lauren", "COLD CULTURE", "Nike"]],
  ["Jackets", ["Polo Ralph Lauren", "TOM FORD", "Purple Brand"]],
  ["Blazers", ["Polo Ralph Lauren", "TOM FORD", "Purple Label"]],
  ["Shirts", ["Polo Ralph Lauren", "Burberry", "COLD CULTURE"]],
  ["Vests", ["Polo Ralph Lauren", "Burberry", "Ralph Lauren"]],
  ["Pants", ["COLD CULTURE", "Polo Ralph Lauren", "Burberry"]],
  ["Outerwear", ["Polo Ralph Lauren", "Burberry", "TOM FORD"]],
  ["Tops", ["COLD CULTURE", "Polo Ralph Lauren", "Burberry"]],
  ["Tank-Tops", ["COLD CULTURE", "Purple Brand", "TOM FORD"]],
  ["Dresses", ["TOM FORD", "Self-Portrait", "ALAÏA"]],
];
console.log("Categories");
for (const [name, brands] of CATEGORIES) {
  const options = [3, 2, 1].map((k) => `${name} from ${amp(brands.slice(0, k))}`);
  for (const reserve of ["", " — Page 2", " — Page 12"]) {
    const title = landingTitle(options, MORE, reserve);
    const shown = shownTitleLength(title + reserve);
    check(`${title}${reserve}`, inRange(shown) && title.startsWith(`${name} from `), ` (${shown})`);
  }
}
// The rule's order: all three brands while the suffix fits, fewer brands before the suffix goes.
check("Dresses keeps three brands and the suffix", landingTitle([3, 2, 1].map((k) => `Dresses from ${amp(["TOM FORD", "Self-Portrait", "ALAÏA"].slice(0, k))}`)) === "Dresses from TOM FORD, Self-Portrait & ALAÏA");
check("Jeans drops a brand, keeps the suffix", landingTitle([3, 2, 1].map((k) => `Jeans from ${amp(["Purple Brand", "Racer Worldwide®", "Polo Ralph Lauren"].slice(0, k))}`)) === "Jeans from Purple Brand & Racer Worldwide®");

// ── Brands and a brand's category: short ones get true facts, not filler ────
const SHORT = [
  // [options, audience, expected]
  [["Coach Bags"], " for Women", "Coach Bags for Women"],
  [["Vans Sneakers"], " for Men & Women", "Vans Sneakers for Men & Women"],
  [["Hellstar Pants"], "", "Hellstar Pants — Compare Prices"],
  [["47 Hats for Men", "47 Hats"], "", "47 Hats for Men — Compare Prices"],
  [["Barbour"], " for Men", "Barbour for Men — Compare Prices"],
  [["Stüssy Hoodies for Men & Women", "Stüssy Hoodies"], "", "Stüssy Hoodies for Men & Women"],
];
console.log("Short brand titles");
for (const [options, audience, expected] of SHORT) {
  const title = landingTitle(options, [audience, ...MORE].filter(Boolean));
  const shown = shownTitleLength(title);
  check(`${title}`, inRange(shown) && title === expected, ` (${shown})${title === expected ? "" : ` — expected "${expected}"`}`);
}
check("page 2 of a short title needs nothing added", landingTitle(["Coach Bags"], [" for Women", ...MORE], " — Page 2") === "Coach Bags");

// ── Service pages: their fixed titles ───────────────────────────────────────
const SERVICE = ["about/layout.tsx", "blog/page.tsx", "sitemap-page/page.tsx", "contacts/page.tsx", "brands/page.tsx", "cookie/page.tsx", "privacy/page.tsx", "plans/layout.tsx", "terms/page.tsx", "refund/page.tsx"];
console.log("Service pages");
const seen = new Set();
for (const file of SERVICE) {
  const src = fs.readFileSync(path.join(ROOT, "src/app", file), "utf8");
  const title = src.match(/pageMetadata\(\{\s*title:\s*"([^"]+)"/)?.[1];
  const shown = title ? shownTitleLength(title) : 0;
  check(`/${file.split("/")[0]}: ${title}`, Boolean(title) && inRange(shown) && !seen.has(title), ` (${shown})`);
  seen.add(title);
}

// ── 404: its own title, whole, in both languages (G2-173) ──────────────────
// Not in the sitemap and never indexed, so the 30–65 rule does not apply.
console.log("404");
{
  const titles = fs.readFileSync(path.join(ROOT, "src/app/not-found-title.ts"), "utf8");
  const page = fs.readFileSync(path.join(ROOT, "src/app/not-found.tsx"), "utf8");
  const view = fs.readFileSync(path.join(ROOT, "src/app/NotFoundView.tsx"), "utf8");
  check('en: "Page not found — GOO Fashion"', titles.includes('en: "Page not found — GOO Fashion"'));
  check('uk: "Сторінку не знайдено — GOO Fashion"', titles.includes('uk: "Сторінку не знайдено — GOO Fashion"'));
  check("the server sends it whole, not through the template", /title:\s*\{\s*absolute:\s*NOT_FOUND_TITLE\.en\s*\}/.test(page));
  check("the page switches it with the language", /document\.title\s*=\s*t\.tab/.test(view) && view.includes("NOT_FOUND_TITLE.uk"));
}

// ── A live site: every landing and service page ─────────────────────────────
const site = process.argv[2]?.replace(/\/$/, "");
if (site) {
  const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'");
  const paths = [];
  for (const map of ["brands", "pages"]) {
    const xml = await (await fetch(`${site}/sitemap/${map}.xml`)).text();
    for (const [, url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.push(new URL(url).pathname);
  }
  const queue = [...new Set(paths)].filter((p) => !p.startsWith("/blog/"));
  const titles = new Map();
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const p = queue.shift();
        for (let attempt = 1; ; attempt++) {
          try {
            const html = await (await fetch(site + p, { signal: AbortSignal.timeout(30_000) })).text();
            const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
            if (title === undefined) throw new Error("no <title>");
            titles.set(p, decode(title));
            break;
          } catch (e) {
            if (attempt === 3) titles.set(p, `ERROR ${e.message}`);
          }
        }
      }
    }),
  );
  console.log(`\n${site}: ${titles.size} pages`);
  const byTitle = new Map();
  for (const [p, t] of titles) byTitle.set(t, [...(byTitle.get(t) ?? []), p]);
  let bad = 0;
  for (const [p, t] of [...titles].sort()) {
    const ok = !t.startsWith("ERROR") && inRange(t.length);
    if (!ok) {
      check(`${p}: ${t}`, false, ` (${t.length})`);
      bad++;
    }
  }
  for (const [t, ps] of byTitle) if (ps.length > 1) check(`same title on ${ps.join(", ")}: ${t}`, false);
  const lengths = [...titles.values()].map((t) => t.length);
  check(`${titles.size - bad} of ${titles.size} titles are ${PAGE_TITLE_MIN}–${PAGE_TITLE_MAX} characters`, bad === 0, ` (shortest ${Math.min(...lengths)}, longest ${Math.max(...lengths)})`);
}

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
