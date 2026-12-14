#!/usr/bin/env node
/**
 * The G2-170 rule without a running site: every "brand × subcategory" link on
 * a subcategory page leads to a page that exists and counts what the link says.
 *
 *   node scripts/brand-links-check/local.mjs
 *
 * Loads src/lib/server/landing.ts through jiti. Without Supabase keys the
 * landings are cut from the bundled demo catalogue (before the fix it found 5
 * broken links there: /brands/cos/t-shirts and others). For every subcategory
 * page it takes its brand links and opens each with brandSubcategoryLanding,
 * the function the page itself calls. Exit 1 on any link with no page or
 * another count. The live check — scripts/brand-links-check/live.mjs.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
// jiti comes with Next's toolchain (Tailwind): it loads the app's TypeScript as is.
import { createJiti } from "jiti";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(ROOT, "src") } });

(async () => {
  const L = await jiti.import(path.join(ROOT, "src/lib/server/landing.ts"));
  const subs = (await L.allLandings()).filter((p) => p.kind === "subcategory");
  let links = 0;
  const bad = [];
  for (const p of subs) {
    for (const section of await L.relatedLinks(p)) {
      for (const link of section.links) {
        const m = link.path.match(/^\/brands\/([^/]+)\/([^/]+)$/);
        if (!m) continue;
        links++;
        const page = await L.brandSubcategoryLanding(m[1], m[2]);
        if (!page?.count) bad.push(`${link.path} (on ${p.path}): no page`);
        else if (page.count !== link.count) bad.push(`${link.path} (on ${p.path}): link says ${link.count}, page ${page.count}`);
      }
    }
  }
  console.log(`${subs.length} subcategory pages, ${links} brand × subcategory links`);
  for (const line of bad) console.log(`FAIL ${line}`);
  console.log(bad.length ? `FAIL: ${bad.length}` : "OK: every link has its page and its count");
  process.exit(bad.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
