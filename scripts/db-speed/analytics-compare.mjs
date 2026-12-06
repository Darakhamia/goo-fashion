// Analytics on the stand: the database function (migration 037) and the old
// in-Node counting must give the same numbers (G2-58).
//
//   node scripts/db-speed/analytics-compare.mjs [--edge]
//
// Plain JS on purpose: Node strips the types of the .ts module it imports,
// while the site's type check and build stay out of this file.
// Needs the stand database from setup-db.sh with seed.sql loaded. For each
// range it counts both ways over the same window and prints every field that
// differs. --edge first adds a few hundred rows the seed lacks: odd referrers,
// UTM tags, empty devices, outfit pages, search queries in different case,
// funnel events. They land in the stand database only.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { RANGES, makeWindow, countInDb, countFromRows, toReport } from "../../src/lib/server/analytics-report.ts";

const WORK = process.env.DB_SPEED_DIR ?? "/tmp/goo-db-speed";
const REST = `http://localhost:${process.env.DB_SPEED_REST_PORT ?? 3301}`;
const sb = createClient(REST, readFileSync(`${WORK}/service-role.jwt`, "utf8").trim(), {
  auth: { persistSession: false },
  // PostgREST on the stand serves at its root, without Supabase's /rest/v1.
  global: { fetch: (url, init) => fetch(String(url).replace("/rest/v1", ""), init) },
});

if (process.argv.includes("--edge")) {
  const now = Date.now();
  const at = (i) => new Date(now - (i * 7_919_993) % (40 * 86_400_000)).toISOString();
  const referrers = [
    null, "", "https://www.google.com/search?q=x", "https://WWW.Instagram.com/", "http://t.co/abc",
    "android-app://com.google.android.gm/", "about:blank", "not a url", "https://user:pw@www.example.org:8443/p",
    "file:///tmp/x", "https://l.facebook.com/l.php?u=1",
  ];
  const pv = Array.from({ length: 400 }, (_, i) => ({
    ts: at(i),
    session_id: `edge-${i % 37}`,
    user_id: i % 5 === 0 ? "" : i % 3 === 0 ? `edge-user-${i % 7}` : null,
    path: ["/outfit/o-1", "/outfit/o-2?x=1", "/product/p-000005#a", "/product/p-000009", "/blog"][i % 5],
    referrer: referrers[i % referrers.length],
    utm_source: [null, "", "newsletter", "tiktok"][i % 4],
    country: [null, "", "UA", "PL"][i % 4],
    device: [null, "", "tablet"][i % 3],
    browser: [null, "Firefox"][i % 2],
    load_ms: i % 4 === 0 ? null : 300 + (i * 37) % 2000,
  }));
  const ev = Array.from({ length: 300 }, (_, i) => ({
    ts: at(i + 1000),
    session_id: `edge-${i % 37}`,
    event: ["search", "save_outfit", "generate_success", "generate_error", "search"][i % 5],
    props: [{ query: "  Jacket " }, { query: "jacket" }, { query: "ЧЕРНОЕ платье" }, { query: "черное платье" },
      { query: "   " }, { query: 5 }, null, ["query"]][i % 8],
  }));
  for (const [table, rows] of [["page_views", pv], ["analytics_events", ev]]) {
    const { error } = await sb.from(table).insert(rows);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log("edge rows added: 400 page_views, 300 analytics_events");
}

/** Paths of every leaf that differs between a and b. */
function diff(a, b, path = "") {
  if (isDeepStrictEqual(a, b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => diff(a[k], b[k], `${path}.${k}`));
  }
  return [`${path}: db=${JSON.stringify(a)} rows=${JSON.stringify(b)}`];
}

let failed = false;
for (const range of RANGES) {
  const w = makeWindow(range, Date.now());
  const t0 = performance.now();
  const db = await countInDb(sb, w);
  const t1 = performance.now();
  const rows = await countFromRows(sb, w);
  const t2 = performance.now();
  if (!db) throw new Error("goo_analytics_report is missing: is migration 037 applied?");
  const d = diff(toReport(db, w), toReport({ ...rows, truncated: false }, w));
  const r = toReport(db, w);
  console.log(
    `${range.padEnd(3)}  views ${String(r.summary.pageViews).padStart(6)}  sessions ${String(r.summary.sessions).padStart(5)}` +
    `  db ${Math.round(t1 - t0)} ms  rows ${Math.round(t2 - t1)} ms${rows.truncated ? " (rows truncated)" : ""}` +
    `  ${d.length ? `${d.length} DIFFERENCES` : "same"}`,
  );
  for (const line of d.slice(0, 40)) console.log(`     ${line}`);
  if (d.length) failed = true;
}
process.exit(failed ? 1 : 0);
