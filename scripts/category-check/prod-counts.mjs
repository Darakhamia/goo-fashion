// Every category page against its catalogue (G2-125), on a running site:
//
//   node scripts/category-check/prod-counts.mjs [https://goo-fashion.com]
//
// For each group of the live tree (/api/categories) and each subcategory with
// a page: the count /c/<group>[/<sub>] prints ("See all N" or "N pieces"),
// the count /browse prints from the server for the same link, and the total
// /api/products/list answers for it (what the page shows after it loads).
// A subcategory without a page (404: nothing filed under it) is skipped.
// Exits 1 if any three disagree. Pages are cached for up to 5 minutes, so
// right after a deploy run it twice.
const BASE = (process.argv[2] ?? "https://goo-fashion.com").replace(/\/$/, "");
const slug = (s) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function text(path) {
  const res = await fetch(BASE + path);
  return { status: res.status, body: res.status === 200 ? await res.text() : "" };
}
const number = (s) => (s ? Number(s.replace(/[^\d]/g, "")) : undefined);
const pageCount = (html) => number(html.match(/See all ([\d,]+)/)?.[1] ?? html.match(/([\d,]+) pieces/)?.[1]);

async function apiTotal(labels) {
  const q = new URLSearchParams({ surface: "browse", limit: "1" });
  for (const l of labels) q.append("subcat", l);
  q.set("fresh", String(Date.now())); // past the CDN's copy
  const res = await fetch(`${BASE}/api/products/list?${q}`);
  return (await res.json()).total;
}

const { groups } = await (await fetch(`${BASE}/api/categories`)).json();
const rows = [];
for (const g of groups) {
  const picks = [{ path: `/c/${g.id}`, browse: `/browse?cat=${g.id}`, labels: g.items.map((i) => i.label) }];
  for (const i of g.items) {
    picks.push({ path: `/c/${g.id}/${slug(i.label)}`, browse: `/browse?subcat=${encodeURIComponent(i.label)}`, labels: [i.label] });
  }
  for (const p of picks) {
    const page = await text(p.path);
    if (page.status === 404) continue;
    const browse = await text(p.browse);
    const row = {
      path: p.path,
      page: pageCount(page.body),
      server: number(browse.body.match(/([\d,]+) pieces/)?.[1]),
      api: await apiTotal(p.labels),
    };
    row.ok = row.page !== undefined && row.page === row.server && row.server === row.api;
    rows.push(row);
    console.log(`${row.ok ? "ok  " : "FAIL"} ${p.path.padEnd(34)} page ${row.page}  browse ${row.server}  after load ${row.api}`);
  }
}
const bad = rows.filter((r) => !r.ok).length;
console.log(`\n${rows.length - bad} of ${rows.length} pages agree${bad ? `, ${bad} differ` : ""}.`);
process.exit(bad ? 1 : 0);
