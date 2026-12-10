/**
 * The AI stylist on 30 requests, before and after its catalogue index (G2-39).
 *
 *   node scripts/stylist-eval/fetch.mjs        # the public catalogue
 *   bash scripts/stylist-eval/db.sh            # Postgres with stylist_candidates (033)
 *   npx tsx scripts/stylist-eval/run.mts        # the check
 *   npx tsx scripts/stylist-eval/run.mts --answers answers.json   # saved model answers
 *
 * No model and no key. Each request goes through the chat route's own steps
 * (stylist/intent, stylist/request, stylist_candidates in a real Postgres,
 * stylist/candidates) twice: "before" — the list as the stylist got it
 * before G2-39 (words, categories, gender, budget only); "after" — with the colour, season, occasion and style of the request.
 *
 * The model is a stand-in that does what the prompt asks and nothing smarter:
 * for a single item it takes the first four pieces of the requested categories
 * in the order the list shows them; for a whole look, the first piece of each
 * slot (top, bottom or dress, shoes, outer layer). So the score says how good
 * the list is that the model chooses from. With `--answers`, the real model's
 * answers ({"q01": ["id", …], …}, from a stand or a log) are scored instead,
 * including whether each id exists.
 *
 * "Fits" is judged by queries.json against the catalogue's own data — colour
 * groups set in the studio, name, subcategory, gender, price, style tags — not
 * by the stylist's facets, so the index cannot mark its own homework.
 *
 * Exits 1 when "after" fits worse than "before" overall.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { readStylistIntent } from "../../src/lib/server/stylist/intent";
import { augmentQuery, candidateParams, requestText, wantsFullLook, type CandidateParams } from "../../src/lib/server/stylist/request";
import { readRequestFacets } from "../../src/lib/server/stylist/facets";
import { finishCandidates, hasColour, poolParams } from "../../src/lib/server/stylist/candidates";
import { STANDARD_COLORS } from "../../src/lib/catalogue/standard-colors";

const DIR = process.env.STYLIST_EVAL_DIR ?? "/tmp/goo-stylist-eval";
const PGPORT = process.env.STYLIST_EVAL_PGPORT ?? "5546";
const HERE = path.dirname(new URL(import.meta.url).pathname);

interface Query {
  id: string;
  text: string;
  look?: boolean;
  categories?: string[];
  gender?: "men" | "women";
  maxUsd?: number;
  colours?: string[];
  avoidColours?: string[];
  require?: string;
  exclude?: string;
  styles?: string[];
}

interface CatalogueProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory?: string;
  colors: string[];
  colorGroupIds?: number[];
  material: string;
  styleKeywords: string[];
  gender?: string;
  priceMin: number;
}

interface Row {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string | null;
  gender: string | null;
  price_usd: number;
  style_keywords: string[];
}

// ── Inputs ──────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const answersFile = args.includes("--answers") ? args[args.indexOf("--answers") + 1] : null;
const { queries } = JSON.parse(fs.readFileSync(path.join(HERE, "queries.json"), "utf8")) as { queries: Query[] };
const catalogue = JSON.parse(fs.readFileSync(path.join(DIR, "catalogue.json"), "utf8")) as {
  fetchedAt: string;
  products: CatalogueProduct[];
};
const byId = new Map(catalogue.products.map((p) => [p.id, p]));
const groupName = new Map(STANDARD_COLORS.map((c) => [c.id, c.name]));

// ── The database ────────────────────────────────────────────────────────────

const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;
const arr = (a: string[] | null) => (a ? `array[${a.map(lit).join(",")}]::text[]` : "null::text[]");
const num = (n: number | null) => (n === null ? "null::numeric" : String(n));

function stylistCandidates(p: CandidateParams): Row[] {
  const sql = `select coalesce(json_agg(t), '[]') from stylist_candidates(
    ${lit(p.query_text)}, ${p.match_count}, ${arr(p.filter_categories)}, ${arr(p.prefer_subcategories)},
    ${num(p.max_price_usd)}, ${p.filter_gender ? lit(p.filter_gender) : "null::text"}, ${p.per_category}, ${p.per_brand}${
      hasColour(p) ? `, ${arr(p.prefer_color_groups ?? null)}, ${arr(p.avoid_color_groups ?? null)}` : ""}) t`;
  const out = execFileSync("psql", ["-h", "localhost", "-p", PGPORT, "-U", "postgres", "-At", "-c", sql], {
    encoding: "utf8",
    maxBuffer: 64 << 20,
  });
  return JSON.parse(out) as Row[];
}

// ── The stand-in model ──────────────────────────────────────────────────────

const SLOTS: string[][] = [
  ["tops", "shirts", "knitwear"],
  ["bottoms", "jeans", "skirts", "shorts", "dresses"],
  ["footwear"],
  ["outerwear", "blazers"],
];

/** The order the prompt lists them: grouped by category, first-seen first. */
function promptOrder<T extends { category: string }>(list: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const p of list) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
  return [...groups.values()].flat();
}

function standInPicks(list: Row[], look: boolean, categories: string[]): string[] {
  const shown = promptOrder(list);
  // A look of named pieces ("heels and a clutch"): one of each.
  if (look && categories.length) {
    return categories.map((c) => shown.find((p) => p.category === c)?.id).filter((id): id is string => !!id);
  }
  if (look) {
    return SLOTS.map((slot) => shown.find((p) => slot.includes(p.category))?.id).filter((id): id is string => !!id);
  }
  const wanted = shown.filter((p) => !categories.length || categories.includes(p.category));
  return (wanted.length ? wanted : shown).slice(0, 4).map((p) => p.id);
}

// ── Fit ─────────────────────────────────────────────────────────────────────

function fits(q: Query, p: CatalogueProduct | undefined): string | null {
  if (!p) return "not in catalogue";
  const text = `${p.name} ${p.subcategory ?? ""}`;
  if (q.categories?.length && !q.look && !q.categories.includes(p.category)) return `category ${p.category}`;
  if (q.gender && p.gender && p.gender !== "unisex" && p.gender !== q.gender) return `gender ${p.gender}`;
  if (q.maxUsd && p.priceMin > q.maxUsd) return `price ${Math.round(p.priceMin)}`;
  const groups = (p.colorGroupIds ?? []).map((id) => groupName.get(id) ?? "");
  if (q.colours?.length && !groups.some((g) => q.colours!.includes(g))) return `colour ${groups.join("/") || "none"}`;
  if (q.avoidColours?.length && groups[0] && q.avoidColours.includes(groups[0])) return `colour ${groups[0]}`;
  if (q.require && !new RegExp(q.require, "i").test(text)) return `not ${q.require.split("|")[0]}`;
  if (q.exclude && new RegExp(q.exclude, "i").test(text)) return `is ${text.match(new RegExp(q.exclude, "i"))![0]}`;
  if (q.styles?.length && !p.styleKeywords.some((s) => q.styles!.includes(s))) return `style ${p.styleKeywords.join("/") || "none"}`;
  return null;
}

interface Scored {
  picks: number;
  fit: number;
  listFit: number;
  listSize: number;
  misses: string[];
}

function score(q: Query, picks: string[], list: Row[]): Scored {
  const reasons = picks.map((id) => fits(q, byId.get(id)));
  const listFit = list.filter((p) => fits(q, byId.get(p.id)) === null).length;
  return {
    picks: picks.length,
    fit: reasons.filter((r) => r === null).length,
    listFit,
    listSize: list.length,
    misses: reasons.filter((r): r is string => r !== null),
  };
}

// ── Run ─────────────────────────────────────────────────────────────────────

const answers: Record<string, string[]> | null = answersFile ? JSON.parse(fs.readFileSync(answersFile, "utf8")) : null;
const results: Array<{ q: Query; before: Scored; after: Scored }> = [];

for (const q of queries) {
  // The chat route's steps for a first message (route.ts, "Catalog search").
  const intent = await readStylistIntent(q.text);
  const intentText = requestText(q.text, [], intent.garments.length > 0 || intent.budget !== null);
  const fullLook = wantsFullLook(intentText);
  const searchQuery = [augmentQuery(intentText), ...intent.terms].join(" ");
  const params = candidateParams(searchQuery, intent, fullLook, intent.gender);
  const wanted = readRequestFacets(intentText, intent.garments);
  const look = q.look ?? fullLook;

  const beforeList = stylistCandidates(params);

  const pool = stylistCandidates(poolParams(params, wanted));
  const extras = new Map(pool.map((r) => [r.id, { colors: byId.get(r.id)?.colors ?? [], material: byId.get(r.id)?.material ?? "" }]));
  const afterList = finishCandidates(pool, extras, wanted, params);

  const cats = q.look ? [] : q.categories ?? intent.categories;
  const beforePicks = standInPicks(beforeList, look, cats);
  const afterPicks = answers?.[q.id] ?? standInPicks(afterList, look, cats);
  results.push({ q, before: score(q, beforePicks, beforeList), after: score(q, afterPicks, afterList) });
}

// ── Report ──────────────────────────────────────────────────────────────────

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "—");
const passes = (s: Scored) => s.picks > 0 && s.fit / s.picks >= 0.75;
const sum = (k: "before" | "after", f: (s: Scored) => number) => results.reduce((n, r) => n + f(r[k]), 0);

console.log(`Catalogue: ${catalogue.products.length} products, fetched ${catalogue.fetchedAt}`);
console.log(answers ? "After: saved model answers" : "Model: stand-in (first pieces of the list, as shown)");
console.log("");
console.log("id   | before: picks fit, list fit | after: picks fit, list fit | request");
for (const { q, before, after } of results) {
  const b = `${before.fit}/${before.picks} ${pct(before.listFit, before.listSize).padStart(4)}`;
  const a = `${after.fit}/${after.picks} ${pct(after.listFit, after.listSize).padStart(4)}`;
  console.log(`${q.id}  | ${b.padEnd(26)}| ${a.padEnd(26)}| ${q.text}`);
  if (after.misses.length) console.log(`       after misses: ${after.misses.join("; ")}`);
}
const summary = {
  before: {
    picksFit: pct(sum("before", (s) => s.fit), sum("before", (s) => s.picks)),
    listFit: pct(sum("before", (s) => s.listFit), sum("before", (s) => s.listSize)),
    queriesOk: results.filter((r) => passes(r.before)).length,
  },
  after: {
    picksFit: pct(sum("after", (s) => s.fit), sum("after", (s) => s.picks)),
    listFit: pct(sum("after", (s) => s.listFit), sum("after", (s) => s.listSize)),
    queriesOk: results.filter((r) => passes(r.after)).length,
  },
};
console.log("");
console.log(`Picks that fit:        before ${summary.before.picksFit}, after ${summary.after.picksFit}`);
console.log(`List that fits:        before ${summary.before.listFit}, after ${summary.after.listFit}`);
console.log(`Requests answered well (≥ 3 of 4 picks fit): before ${summary.before.queriesOk}/30, after ${summary.after.queriesOk}/30`);
fs.writeFileSync(path.join(DIR, "result.json"), JSON.stringify({ summary, results }, null, 2));

if (sum("after", (s) => s.fit) / Math.max(1, sum("after", (s) => s.picks)) <
    sum("before", (s) => s.fit) / Math.max(1, sum("before", (s) => s.picks))) {
  console.log("FAIL: after fits worse than before");
  process.exit(1);
}
