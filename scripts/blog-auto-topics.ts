/**
 * Does every topic of the automatic Journal (G2-29) find products to link?
 *
 *   npx tsx scripts/blog-auto-topics.ts                  # the live site's catalogue
 *   npx tsx scripts/blog-auto-topics.ts catalogue.json   # a saved copy of /api/products
 *
 * Reads the public catalogue (/api/products, no key needed, 100 cards a page
 * until X-Total-Count) and runs each line
 * of topics.ts through the same pickProducts the cron uses. Prints how many
 * products each topic would get to choose from, and checks the plan itself:
 * unique slugs and keywords, no three articles in a row about one brand.
 * Exits non-zero when a topic has fewer than MIN_PRODUCTS. Run it after adding
 * topics.
 */
import { readFileSync } from "node:fs";
import type { Product } from "../src/lib/types";
import { BLOG_TOPICS } from "../src/lib/server/blog-auto/topics";
import { MIN_PRODUCTS, pickProducts } from "../src/lib/server/blog-auto/products";
import { landingSlug } from "../src/lib/landing-paths";

/** The whole public catalogue, a page of 100 at a time. */
async function readCatalogue(site: string): Promise<Product[]> {
  const all: Product[] = [];
  for (;;) {
    const url = `${site}/api/products?limit=100&offset=${all.length}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} answered ${r.status}`);
    const page = (await r.json()) as Product[];
    all.push(...page);
    const total = Number(r.headers.get("x-total-count"));
    if (page.length === 0 || all.length >= total || !Number.isFinite(total)) return all;
  }
}

async function main() {
  const file = process.argv[2];
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://goo-fashion.com").replace(/\/$/, "");
  const catalogue: Product[] = file ? JSON.parse(readFileSync(file, "utf8")) : await readCatalogue(site);
  console.log(`${catalogue.length} products, ${BLOG_TOPICS.length} topics\n`);

  let failed = 0;
  const fail = (what: string) => {
    console.log(`FAIL ${what}`);
    failed++;
  };

  BLOG_TOPICS.forEach((t, i) => {
    const n = pickProducts(t, catalogue).length;
    const line = `${String(i + 1).padStart(2)}. ${t.slug} — ${n} products`;
    if (n < MIN_PRODUCTS) fail(`${line}, at least ${MIN_PRODUCTS} are needed`);
    else console.log(`ok   ${line}`);
  });

  const dup = (key: "slug" | "keyword") => {
    const seen = new Set<string>();
    for (const t of BLOG_TOPICS) {
      const v = t[key].toLowerCase();
      if (seen.has(v)) fail(`${key} "${v}" is used twice`);
      seen.add(v);
    }
  };
  dup("slug");
  dup("keyword");

  for (let i = 2; i < BLOG_TOPICS.length; i++) {
    const b = BLOG_TOPICS.slice(i - 2, i + 1).map((t) => (t.brand ? landingSlug(t.brand) : ""));
    if (b[0] && b[0] === b[1] && b[1] === b[2]) fail(`three articles in a row about ${b[0]} (${i - 1}–${i + 1})`);
  }

  console.log(failed ? `\n${failed} problem(s)` : "\nall topics have products");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
