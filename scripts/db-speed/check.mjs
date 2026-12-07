// Speed check (G2-15): compares a measure.mjs report with the limits in
// budgets.json. Any page over a limit, with another HTTP status or missing
// from the report is red, and the script exits 1 — that fails the CI job.
//
//   node scripts/db-speed/check.mjs [--report=/tmp/goo-db-speed/report.json] [--budgets=…/budgets.json]
//   node scripts/db-speed/check.mjs --write [--report=…]   # new limits from a report
//
// Limits per page: database queries, MB read from the database, MB sent to the
// browser (page + /api answers), Clerk calls, time until the page is quiet.
// --write sets them from a run with a margin (see LIMIT below); queries and
// bytes barely move between runs, time does, so time gets the widest margin.
// With GITHUB_STEP_SUMMARY set, the table also goes to the job summary.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPORT = args.report || "/tmp/goo-db-speed/report.json";
const BUDGETS = args.budgets || path.join(HERE, "budgets.json");
const MB = 1e6;

const measured = (e) => ({
  status: e.status,
  db: e.db,
  dbMB: e.dbBytes / MB,
  browserMB: (e.htmlBytes + e.apiBytes) / MB,
  clerk: e.clerk,
  ms: e.idleMs,
});

const round1 = (x) => Math.ceil(x * 10) / 10;
const LIMIT = {
  db: (x) => Math.ceil(x * 1.3) + 3,
  dbMB: (x) => round1(x * 1.5 + 0.3),
  browserMB: (x) => round1(x * 1.5 + 0.3),
  clerk: (x) => x + 1,
  ms: (x) => Math.max(3000, Math.ceil((x * 2.5) / 100) * 100),
};
const LABEL = { db: "queries", dbMB: "MB from db", browserMB: "MB to browser", clerk: "Clerk", ms: "ms" };

const report = JSON.parse(fs.readFileSync(REPORT, "utf8"));

if (args.write) {
  const broken = report.filter((e) => e.error);
  if (broken.length) {
    console.error(`not writing limits: ${broken.map((e) => `${e.name} (${e.error})`).join(", ")}`);
    process.exit(1);
  }
  const old = fs.existsSync(BUDGETS) ? JSON.parse(fs.readFileSync(BUDGETS, "utf8")) : {};
  const pages = {};
  for (const e of report) {
    const m = measured(e);
    pages[e.name] = { url: e.url, status: m.status, ...Object.fromEntries(Object.keys(LIMIT).map((k) => [k, LIMIT[k](m[k])])) };
  }
  fs.writeFileSync(BUDGETS, JSON.stringify({ ...old, measuredOn: args.note || old.measuredOn, pages }, null, 2) + "\n");
  console.log(`${Object.keys(pages).length} pages → ${BUDGETS}`);
  process.exit(0);
}

const { pages } = JSON.parse(fs.readFileSync(BUDGETS, "utf8"));
const byName = new Map(report.map((e) => [e.name, e]));
const rows = [];
let red = 0;
for (const [name, limit] of Object.entries(pages)) {
  const e = byName.get(name);
  if (!e) {
    rows.push({ name, ok: false, cells: [], why: "not measured" });
    red++;
    continue;
  }
  const m = measured(e);
  const why = [];
  if (e.error) why.push(e.error.split("\n")[0]);
  if (m.status !== limit.status) why.push(`HTTP ${m.status}, expected ${limit.status}`);
  const cells = Object.keys(LABEL).map((k) => {
    const over = m[k] > limit[k];
    if (over) why.push(`${LABEL[k]} ${fmt(k, m[k])} > ${fmt(k, limit[k])}`);
    return { k, value: m[k], limit: limit[k], over };
  });
  const ok = why.length === 0;
  if (!ok) red++;
  rows.push({ name, ok, cells, why: why.join("; ") });
}

function fmt(k, x) {
  return k.endsWith("MB") ? x.toFixed(1) : String(Math.round(x));
}

const head = ["page", ...Object.values(LABEL)];
console.log(head.map((h, i) => (i ? h.padStart(14) : h.padEnd(24))).join(""));
for (const r of rows) {
  const cells = r.cells.map((c) => `${fmt(c.k, c.value)}/${fmt(c.k, c.limit)}${c.over ? "!" : ""}`.padStart(14)).join("");
  console.log(`${r.ok ? "ok " : "RED"} ${r.name.padEnd(20)}${cells}${r.ok ? "" : "  ← " + r.why}`);
}
console.log(`\n${rows.length - red} of ${rows.length} pages within limits${red ? `, ${red} red` : ""}. Cells: measured/limit.`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [
    `### Speed check: ${red ? `🔴 ${red} red` : "🟢 all within limits"}`,
    "",
    `| | page | ${Object.values(LABEL).join(" | ")} | why |`,
    `|---|---|${Object.keys(LABEL).map(() => "---:").join("|")}|---|`,
    ...rows.map((r) => `| ${r.ok ? "🟢" : "🔴"} | ${r.name} | ${r.cells.map((c) => `${fmt(c.k, c.value)} / ${fmt(c.k, c.limit)}`).join(" | ")} | ${r.why} |`),
    "",
    "Measured / limit. Limits: `scripts/db-speed/budgets.json`, how to change them: `docs/wiki/db-speed.md`.",
  ];
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join("\n") + "\n");
}
process.exit(red ? 1 : 0);
