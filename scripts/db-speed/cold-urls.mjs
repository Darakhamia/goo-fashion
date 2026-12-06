#!/usr/bin/env node
// Cold cost of single addresses (G2-57): restarts the stand's `next start`
// before each address, so nothing is remembered from the one before — neither
// the catalogue copy in memory nor a page cached by an earlier visit (every
// address is asked for once per build, prerendered copies are removed) — then asks for it with one plain
// request and reads what it cost from the proxy's log.
//
//   node scripts/db-speed/cold-urls.mjs [--out=/tmp/goo-db-speed/cold.json] [path …]
//
// Needs setup-db.sh, seed.sql and setup-app.sh first. Without paths it runs
// the list below: the small answers G2-57 is about.
import { spawn, execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const WORK = process.env.DB_SPEED_DIR || "/tmp/goo-db-speed";
const PORT = Number(process.env.DB_SPEED_PORT || 3300);
const PROXY = Number(process.env.DB_SPEED_PROXY_PORT || 3302);
const args = process.argv.slice(2);
const out = (args.find((a) => a.startsWith("--out=")) || `--out=${WORK}/cold.json`).slice(6);
const paths = args.filter((a) => !a.startsWith("--"));

const DEFAULT = [
  "/api/admin/retailer-domains",
  "/api/categories?counts=1",
  "/api/admin/ai-outfits?options=1",
  "/brands",
  "/brands/brand-1",
  "/brands/brand-2/pants",
  "/c/outerwear",
  "/c/bottoms/pants",
  "/sitemap.xml",
  "/sitemap-page",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = async (since = 0) => (await fetch(`http://localhost:${PROXY}/__log?since=${since}`)).json();

// Pages built at `next build` (/brands, the sitemaps) would be served from
// disk and cost nothing; without their file Next builds them on the request.
const PRERENDERED = ["brands", "sitemap-page", "sitemap.xml"];

async function restart() {
  for (const pattern of [`next start -p ${PORT}`, "next-server"]) {
    try { execSync(`pkill -f "${pattern}"`); } catch { /* not running */ }
  }
  for (let i = 0; i < 100; i++) {
    try { await fetch(`http://localhost:${PORT}/api/health`); await sleep(100); } catch { break; }
  }
  for (const name of PRERENDERED) {
    execSync(`rm -rf ${WORK}/app/.next/server/app/${name}.{html,rsc,meta,body,segments}`, { shell: "/bin/bash" });
  }
  const env = {
    ...process.env,
    SUPABASE_URL: `http://localhost:${PROXY}`,
    SUPABASE_SERVICE_ROLE_KEY: readFileSync(`${WORK}/service-role.jwt`, "utf8").trim(),
    ADMIN_USER_IDS: "user_harness_admin",
    SUPER_ADMIN_USER_ID: "user_harness_admin",
    NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
    NEXT_TELEMETRY_DISABLED: "1",
  };
  spawn("npx", ["next", "start", "-p", String(PORT)], { cwd: `${WORK}/app`, env, detached: true, stdio: "ignore" }).unref();
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/api/health`)).ok) return; } catch { /* starting */ }
    await sleep(250);
  }
  throw new Error("next start did not come up");
}

const rows = [];
for (const path of paths.length ? paths : DEFAULT) {
  await restart();
  await sleep(500);
  const { next } = await log();
  const t0 = performance.now();
  const res = await fetch(`http://localhost:${PORT}${path}`);
  const body = Buffer.from(await res.arrayBuffer());
  const ms = Math.round(performance.now() - t0);
  await sleep(1500); // stragglers: work a page starts after its first byte
  const entries = (await log(next)).entries.filter((e) => e.kind === "db");
  const row = {
    path,
    status: res.status,
    ms,
    bytes: body.length,
    dbRequests: entries.length,
    dbBytes: entries.reduce((s, e) => s + (e.bytes || 0), 0),
    queries: entries.map((e) => `${e.method} ${e.path.slice(0, 120)} ${e.bytes}B ${e.ms}ms`),
  };
  rows.push(row);
  console.log(
    `${path.padEnd(36)} ${String(row.status).padStart(3)}  db ${String(row.dbRequests).padStart(3)} req ${(row.dbBytes / 1e6).toFixed(2).padStart(7)} MB   answer ${(row.bytes / 1e6).toFixed(2).padStart(6)} MB   ${row.ms} ms`,
  );
}
writeFileSync(out, JSON.stringify(rows, null, 2));
console.log(`\n${out}`);
