// Outside speed check of the live site (G2-15): asks the public pages of
// goo-fashion.com the way a visitor's browser asks for the page itself, three
// times each, and compares the middle time and the size with the "prod" limits
// in budgets.json. A page over a limit or not answering 200 is red: exit 1,
// and the scheduled GitHub Actions run fails (.github/workflows/speed-prod.yml).
//
//   node scripts/db-speed/prod-check.mjs [--base=https://goo-fashion.com]
//
// No secrets and nothing the admin needs: only pages anyone can open. Plain
// requests run no JavaScript, so the site's page-view counter does not see them.
// A product and a brand are taken from links on /browse and /brands.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = (args.base || process.env.SPEED_PROD_URL || "https://goo-fashion.com").replace(/\/$/, "");
const { prod } = JSON.parse(fs.readFileSync(args.budgets || path.join(HERE, "budgets.json"), "utf8"));
const TRIES = 3;
const HEADERS = { "user-agent": "goo-speed-check (GitHub Actions)", "accept-encoding": "gzip, br" };

async function once(url) {
  const t = performance.now();
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: "follow", signal: AbortSignal.timeout(30_000) });
    const body = await res.text();
    return { status: res.status, ms: Math.round(performance.now() - t), kB: Buffer.byteLength(body) / 1e3, body };
  } catch (e) {
    return { status: 0, ms: Math.round(performance.now() - t), kB: 0, body: "", error: String(e.cause?.code || e.name || e) };
  }
}

async function measure(url) {
  const runs = [];
  for (let i = 0; i < TRIES; i++) runs.push(await once(url));
  const sorted = [...runs].sort((a, b) => a.ms - b.ms);
  const mid = sorted[Math.floor(TRIES / 2)];
  return { ...mid, all: runs.map((r) => r.ms), status: runs.find((r) => r.status !== 200)?.status ?? 200, error: runs.find((r) => r.error)?.error };
}

// Pages whose address comes from another page's links.
const PICK = { "{product}": ["/browse", /href="(\/product\/[^"?#]+)"/], "{brand}": ["/brands", /href="(\/brands\/[^"?#/]+)"/] };
const picked = {};

const rows = [];
let red = 0;
for (const [name, limit] of Object.entries(prod.pages)) {
  let url = limit.url;
  for (const [token, [from, re]] of Object.entries(PICK)) {
    if (!url.includes(token)) continue;
    if (!(token in picked)) picked[token] = (await once(BASE + from)).body.match(re)?.[1] ?? null;
    url = picked[token] ? url.replace(token, picked[token]) : null;
  }
  if (!url) {
    rows.push({ name, url: limit.url, ok: false, why: "no link to pick the page from" });
    red++;
    continue;
  }
  const m = await measure(BASE + url);
  const why = [];
  if (m.status !== 200) why.push(`HTTP ${m.status}${m.error ? ` (${m.error})` : ""}`);
  if (m.ms > limit.ms) why.push(`${m.ms} ms > ${limit.ms}`);
  if (m.kB > limit.kB) why.push(`${m.kB.toFixed(0)} kB > ${limit.kB}`);
  const ok = why.length === 0;
  if (!ok) red++;
  rows.push({ name, url, ok, ms: m.ms, all: m.all, kB: m.kB, limit, why: why.join("; ") });
}

for (const r of rows) {
  const nums = r.ms === undefined ? "" : `${String(r.ms).padStart(6)} ms /${String(r.limit.ms).padStart(5)}  ${r.kB.toFixed(0).padStart(5)} kB /${String(r.limit.kB).padStart(5)}  tries ${r.all.join(", ")}`;
  console.log(`${r.ok ? "ok " : "RED"} ${r.name.padEnd(10)} ${nums}${r.ok ? "" : "  ← " + r.why}  ${r.url}`);
}
console.log(`\n${BASE}: ${rows.length - red} of ${rows.length} pages within limits${red ? `, ${red} red` : ""}. Time is the middle of ${TRIES} tries.`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [
    `### Live site speed: ${red ? `🔴 ${red} red` : "🟢 all within limits"}`,
    "",
    "| | page | ms / limit | kB / limit | tries, ms | why |",
    "|---|---|---:|---:|---|---|",
    ...rows.map((r) => `| ${r.ok ? "🟢" : "🔴"} | ${r.name} \`${r.url}\` | ${r.ms ?? ""} / ${r.limit?.ms ?? ""} | ${r.kB?.toFixed(0) ?? ""} / ${r.limit?.kB ?? ""} | ${r.all?.join(", ") ?? ""} | ${r.why} |`),
    "",
    "Limits: `prod` in `scripts/db-speed/budgets.json`.",
  ];
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join("\n") + "\n");
}
process.exit(red ? 1 : 0);
