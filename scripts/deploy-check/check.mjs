// Is goo-fashion.com built from the latest master? (G2-75)
//
// Asks the live site's /api/health for its commit and compares it with master
// on GitHub (src/lib/deploy-lag.mjs). Red — exit 1, so the scheduled run fails
// and GitHub sends the usual failed-run email — when master has had commits
// the site lacks for an hour or more, when the commit is not in the repository
// or not on master, or when the site does not say its commit.
//
//   node scripts/deploy-check/check.mjs [--base=https://goo-fashion.com] [--commit=<sha>]
//
// --commit skips the site and checks that commit instead: a made-up one must
// come out red (how the check itself is tested). GITHUB_TOKEN, when set, is
// only for GitHub's rate limit; the repository is public.
import fs from "node:fs";
import { compareWithMaster, MAX_LAG_MS } from "../../src/lib/deploy-lag.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? true]));
const BASE = (args.base || process.env.SPEED_PROD_URL || "https://goo-fashion.com").replace(/\/$/, "");

let commit = typeof args.commit === "string" ? args.commit : null;
let source = "--commit";
if (!commit) {
  source = `${BASE}/api/health`;
  try {
    const res = await fetch(source, { headers: { "user-agent": "goo-deploy-check (GitHub Actions)" }, signal: AbortSignal.timeout(30_000) });
    commit = res.ok ? ((await res.json()).commit ?? null) : null;
    if (!res.ok) console.log(`${source}: HTTP ${res.status}`);
  } catch (e) {
    console.log(`${source}: ${e.cause?.code || e.name || e}`);
  }
}

const r = await compareWithMaster(commit, { token: process.env.GITHUB_TOKEN });
const short = (s) => (s ? s.slice(0, 7) : "—");
const hours = (ms) => `${(ms / 3_600_000).toFixed(1)} h`;
const lines = {
  current: r.behindBy
    ? `ok: site ${short(r.commit)} is ${r.behindBy} behind master for ${hours(r.lagMs ?? 0)} — a deploy in progress (limit ${hours(MAX_LAG_MS)})`
    : `ok: site ${short(r.commit)} is master`,
  stale: r.since
    ? `RED: site ${short(r.commit)} is ${r.behindBy} commit(s) behind master, which moved on at ${r.since} (${hours(r.lagMs ?? 0)} ≥ ${hours(MAX_LAG_MS)}): the deploy is stuck or failed`
    : `RED: site ${short(r.commit)} is ${r.behindBy} commit(s) behind master and not among master's last 100 steps: the deploy is stuck, or it was built from a branch`,
  unknown_commit: `RED: site commit ${r.commit} is not in the repository`,
  not_master: `RED: site ${short(r.commit)} has commits master does not have — deployed from a branch`,
  no_commit: `RED: ${source} does not report a commit (SOURCE_COMMIT empty, or the site is down)`,
  error: `RED: GitHub did not answer (${r.message}); run again`,
};
const red = r.state !== "current";
console.log(`${lines[r.state]}  [${source}]`);

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Live site on master: ${red ? "🔴" : "🟢"}\n\n${lines[r.state]}\n`);
}
process.exit(red ? 1 : 0);
