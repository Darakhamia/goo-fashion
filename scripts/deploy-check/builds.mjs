// Does goo-fashion.com answer from one build, and is it master? (G2-160)
//
// On 13.12 after a merge Coolify left two containers running (261dfe40 and
// cfdbf303). Requests alternated between them, a page from one asked the other
// for its scripts and got 404, and every page showed "Application error" for
// hours. Nobody was told. This check runs every 10 minutes
// (.github/workflows/prod-watch.yml) and goes red — exit 1, GitHub sends the
// usual failed-run email — when:
//
//   1. /api/health names two or more commits, and still does after WINDOW
//      minutes of re-asking (a normal deploy swaps containers in seconds);
//   2. a commit the site answers with is behind master for MAX_LAG minutes or
//      more, not on master, or unknown (src/lib/deploy-lag.mjs);
//   3. a script or style the home page links to answers other than 200;
//   4. the home page, opened in Chromium, shows "Application error" or fails
//      to load a script chunk.
//
// Only public requests, no secrets. GITHUB_TOKEN, when set, is only for
// GitHub's rate limit.
//
// After a push to master (G2-175) the workflow passes --wait-for=<sha>: first
// wait up to --wait minutes until /api/health answers with that commit (or a
// later master commit), then run the checks above. Red when it never shows up:
// the deploy failed or is stuck. The 13.12 split came right after a merge, and
// GitHub's schedule fires far less often than every 10 minutes.
//
//   node scripts/deploy-check/builds.mjs [--base=https://goo-fashion.com]
//        [--samples=10] [--window=5] [--max-lag=30] [--pause=30]
//        [--wait-for=<sha> [--wait=20]] [--no-browser] [--channel=chrome]
//
// --window and --max-lag are minutes, --pause is seconds between re-asks while
// the site is split. Chromium comes from playwright-core or playwright on
// NODE_PATH; without it step 4 is red unless --no-browser is given.
// --channel=chrome uses the Chrome already installed (GitHub's runners have
// one), so the scheduled run downloads no browser.
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
import { compareWithMaster, cleanCommit, REPO } from "../../src/lib/deploy-lag.mjs";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.length ? v.join("=") : true];
  }),
);
const BASE = String(args.base || process.env.SPEED_PROD_URL || "https://goo-fashion.com").replace(/\/$/, "");
const SAMPLES = Number(args.samples || 10);
const WINDOW_MS = Number(args.window ?? 5) * 60_000;
const MAX_LAG_MS = Number(args["max-lag"] ?? 30) * 60_000;
const PAUSE_MS = Number(args.pause ?? 30) * 1000;
const WAIT_FOR = typeof args["wait-for"] === "string" ? cleanCommit(args["wait-for"]) : null;
const WAIT_MS = Number(args.wait ?? 20) * 60_000;
const UA = "goo-prod-watch (GitHub Actions)";

const short = (s) => (s ? s.slice(0, 7) : "—");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const red = [];
const report = [];
const say = (line) => {
  console.log(line);
  report.push(line);
};

/**
 * One GET on a fresh connection. fetch() keeps the connection open, and the
 * proxy in front of the containers may then send every request to the same
 * one — exactly what must not happen when looking for a second build.
 */
function get(url, { timeout = 30_000 } = {}) {
  const lib = url.startsWith("https:") ? https : http;
  return new Promise((resolve) => {
    const req = lib.get(url, { agent: false, headers: { "user-agent": UA, "cache-control": "no-cache" } }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", (e) => resolve({ status: 0, body: "", error: e.code || e.message }));
    });
    req.setTimeout(timeout, () => req.destroy(new Error("timeout")));
    req.on("error", (e) => resolve({ status: 0, body: "", error: e.code || e.message }));
  });
}

/** SAMPLES health answers → Map(commit → count); "no commit" when unreadable. */
async function sampleCommits() {
  const seen = new Map();
  for (let i = 0; i < SAMPLES; i++) {
    const r = await get(`${BASE}/api/health?w=${Date.now()}-${i}`);
    let commit = null;
    if (r.status === 200) {
      try {
        commit = cleanCommit(JSON.parse(r.body).commit);
      } catch {
        /* not JSON */
      }
    }
    const key = commit ?? `no commit (HTTP ${r.status || r.error})`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return seen;
}
const describe = (seen) => [...seen].map(([k, n]) => `${k.length === 40 ? short(k) : k} ×${n}`).join(", ");

// ── 0. After a push: wait until the site runs that commit ───────────────────
/** Is `commit` the awaited one, or a later master commit that contains it? */
const reached = new Map();
async function hasArrived(commit) {
  if (commit.startsWith(WAIT_FOR) || WAIT_FOR.startsWith(commit)) return true;
  if (!reached.has(commit)) {
    const headers = { accept: "application/vnd.github+json", "user-agent": "goo-deploy-check" };
    if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/compare/${WAIT_FOR}...${commit}?per_page=1`, {
        headers,
        signal: AbortSignal.timeout(15_000),
      });
      if (!r.ok) return false; // GitHub busy or rate-limited: ask again next round
      // "ahead": the site's commit comes after ours and contains it.
      reached.set(commit, (await r.json()).status === "ahead");
    } catch {
      return false; // ask again next round
    }
  }
  return reached.get(commit);
}
if (args["wait-for"] && !WAIT_FOR) {
  console.log(`RED: --wait-for=${args["wait-for"]} is not a commit id`);
  process.exit(1);
}
if (WAIT_FOR) {
  const t0 = Date.now();
  let last = "";
  let arrived = false;
  while (!arrived) {
    const r = await get(`${BASE}/api/health?w=${Date.now()}`);
    let commit = null;
    try {
      commit = r.status === 200 ? cleanCommit(JSON.parse(r.body).commit) : null;
    } catch {
      /* not JSON: the site is restarting */
    }
    const now = commit ? short(commit) : `HTTP ${r.status || r.error}`;
    if (now !== last) console.log(`  waiting for ${short(WAIT_FOR)}: site answers ${now} after ${Math.round((Date.now() - t0) / 1000)} s`);
    last = now;
    if (commit && (await hasArrived(commit))) arrived = true;
    else if (Date.now() - t0 >= WAIT_MS) break;
    else await sleep(20_000);
  }
  const mins = Math.round((Date.now() - t0) / 60_000);
  if (!arrived) {
    red.push(
      `RED: ${short(WAIT_FOR)} did not reach ${BASE} in ${mins} min (the site still answers ${last}) — the deploy failed or is stuck. ` +
        `Look at the deployment in Coolify (docs/wiki/database-deploy.md).`,
    );
  } else {
    say(`ok: ${short(WAIT_FOR)} is live after ${mins} min`);
  }
}

// ── 1. One build? ────────────────────────────────────────────────────────────
const start = Date.now();
let seen = await sampleCommits();
say(`health ×${SAMPLES}: ${describe(seen)}`);
while (seen.size > 1 && Date.now() - start < WINDOW_MS) {
  await sleep(Math.min(PAUSE_MS, Math.max(0, WINDOW_MS - (Date.now() - start))));
  seen = await sampleCommits();
  say(`  again after ${Math.round((Date.now() - start) / 1000)} s: ${describe(seen)}`);
}
const commits = [...seen.keys()].filter((k) => /^[0-9a-f]{7,40}$/.test(k));
if (seen.size > 1) {
  red.push(
    `RED: the site answers from ${seen.size} different builds (${describe(seen)}) for ${Math.round((Date.now() - start) / 60_000)} min — ` +
      `Coolify left an old container running; pages load the other build's scripts and break. Stop the old container or Redeploy (docs/wiki/database-deploy.md).`,
  );
} else if (commits.length === 0) {
  red.push(`RED: ${BASE}/api/health does not report a commit (${describe(seen)}): the site is down, or SOURCE_COMMIT is empty`);
}

// ── 2. Built from master? ────────────────────────────────────────────────────
for (const commit of commits) {
  const r = await compareWithMaster(commit, { token: process.env.GITHUB_TOKEN, maxLagMs: MAX_LAG_MS });
  const lag = r.lagMs != null ? `${Math.round(r.lagMs / 60_000)} min` : "longer than master's last 100 steps";
  const line = {
    current: r.behindBy ? `ok: ${short(commit)} is ${r.behindBy} behind master for ${lag} — a deploy in progress` : `ok: ${short(commit)} is master`,
    stale: `RED: ${short(commit)} is ${r.behindBy} commit(s) behind master for ${lag} (limit ${MAX_LAG_MS / 60_000} min): the deploy is stuck or failed`,
    unknown_commit: `RED: ${short(commit)} is not in the repository`,
    not_master: `RED: ${short(commit)} has commits master does not have — deployed from a branch`,
    error: `RED: GitHub did not answer (${r.message}); run again`,
  }[r.state] ?? `RED: ${short(commit)}: ${r.state}`;
  (line.startsWith("RED") ? red : report).push(line);
  if (!line.startsWith("RED")) console.log(line);
}

// ── 3. Every script of the home page there? ──────────────────────────────────
// Asked a few times on fresh connections: a split site gives different HTML.
const assets = new Set();
let homeBad = null;
for (let i = 0; i < 4; i++) {
  const r = await get(`${BASE}/?w=${Date.now()}-${i}`);
  if (r.status !== 200) homeBad = `HTTP ${r.status || r.error}`;
  for (const m of r.body.matchAll(/["'(](\/_next\/static\/[^"'()\s]+?\.(?:js|css))/g)) assets.add(m[1]);
}
if (homeBad) red.push(`RED: the home page answered ${homeBad}`);
const missing = [];
for (const path of assets) {
  for (let i = 0; i < 2; i++) {
    const r = await get(BASE + path);
    if (r.status !== 200) {
      missing.push(`${r.status || r.error} ${path}`);
      break;
    }
  }
}
if (missing.length) red.push(`RED: ${missing.length} of ${assets.size} home page scripts/styles do not load: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ", …" : ""}`);
else if (assets.size) say(`ok: all ${assets.size} home page scripts/styles answer 200`);
else red.push("RED: the home page links no /_next/static scripts — not the site's HTML");

// ── 4. The home page in a browser ────────────────────────────────────────────
if (!args["no-browser"]) {
  const require = createRequire(import.meta.url);
  let chromium = null;
  for (const name of ["playwright-core", "playwright"]) {
    try {
      chromium = require(name).chromium;
      break;
    } catch {
      /* try the next */
    }
  }
  if (!chromium) {
    red.push("RED: no Playwright on NODE_PATH for the browser check (or pass --no-browser)");
  } else {
    const browser = await chromium.launch(typeof args.channel === "string" ? { channel: args.channel } : {});
    let broken = 0;
    const why = new Set();
    const OPENS = 3;
    for (let i = 0; i < OPENS; i++) {
      const context = await browser.newContext({ userAgent: `Mozilla/5.0 ${UA}` });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (res) => {
        if (res.url().includes("/_next/static/") && res.status() >= 400) errors.push(`${res.status()} ${new URL(res.url()).pathname}`);
      });
      try {
        await page.goto(`${BASE}/?w=${Date.now()}-${i}`, { waitUntil: "load", timeout: 60_000 });
        await page.waitForTimeout(3000);
        const text = await page.evaluate(() => document.body?.innerText ?? "");
        if (/Application error/i.test(text)) errors.unshift("“Application error” on the page");
      } catch (e) {
        errors.unshift(`did not open: ${String(e.message).split("\n")[0]}`);
      }
      const bad = errors.filter((e) => /Application error|did not open|ChunkLoadError|Loading chunk|^\d{3} \/_next/.test(e));
      if (bad.length) {
        broken++;
        bad.slice(0, 3).forEach((e) => why.add(e));
      }
      await context.close();
    }
    await browser.close();
    if (broken) red.push(`RED: the home page is broken in ${broken} of ${OPENS} browser opens: ${[...why].slice(0, 4).join("; ")}`);
    else say(`ok: the home page opens in Chromium ${OPENS} times without "Application error"`);
  }
}

for (const line of red) console.log(line);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### One build, from master: ${red.length ? "🔴" : "🟢"}\n\n${[...red, ...report].map((l) => `- ${l}`).join("\n")}\n`,
  );
}
process.exit(red.length ? 1 : 0);
