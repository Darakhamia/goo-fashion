// Is the live site built from the latest master (G2-75)?
//
// On 07.12 the Coolify build stopped and three merges never reached the site;
// nobody knew until the uptime in /api/health looked odd. This compares the
// commit the site reports with master on GitHub (the repository is public, so
// no token is needed; one is used when given, for the higher rate limit).
//
// Plain JavaScript on purpose: the scheduled check (scripts/deploy-check/
// check.mjs) runs it with bare node, and the dashboard imports it from
// src/lib/server/build-info.ts.

export const REPO = "Darakhamia/goo-fashion";
export const BRANCH = "master";
/** A deploy takes ~10 minutes; behind master for longer than this is a stuck deploy. */
export const MAX_LAG_MS = 60 * 60_000;

/** A full or short hex commit id; Coolify sends "unknown" or nothing when it has none. */
export function cleanCommit(value) {
  const v = String(value ?? "").trim().toLowerCase();
  return /^[0-9a-f]{7,40}$/.test(v) ? v : null;
}

/**
 * Compare `commit` with master.
 *
 * Returns { state, commit, behindBy?, since?, lagMs?, message? }:
 *   current        — the site is master, or behind it for less than MAX_LAG_MS
 *   stale          — master has had commits the site lacks for MAX_LAG_MS or more;
 *                    `since` is when the oldest of them landed on master
 *   unknown_commit — GitHub has no such commit (a made-up id, or a force-push)
 *   not_master     — the site has commits master does not (built from a branch)
 *   no_commit      — the site does not say what it is built from
 *   error          — GitHub did not answer; says nothing about the site
 */
export async function compareWithMaster(commitValue, { fetchImpl = fetch, token, now = Date.now(), maxLagMs = MAX_LAG_MS, repo = REPO } = {}) {
  const commit = cleanCommit(commitValue);
  if (!commit) return { state: "no_commit", commit: null };

  const headers = { accept: "application/vnd.github+json", "user-agent": "goo-deploy-check" };
  if (token) headers.authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetchImpl(`https://api.github.com/repos/${repo}/compare/${commit}...${BRANCH}?per_page=1`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    return { state: "error", commit, message: String(e?.cause?.code || e?.name || e) };
  }
  if (res.status === 404) return { state: "unknown_commit", commit };
  if (!res.ok) return { state: "error", commit, message: `GitHub HTTP ${res.status}` };

  // per_page=1: only the status and the count are read here; the commits and
  // files the answer carries would only make it bigger.
  const body = await res.json();
  if (body.status === "identical") return { state: "current", commit, behindBy: 0 };
  if (body.status !== "ahead") return { state: "not_master", commit, behindBy: body.ahead_by ?? 0 };
  const behindBy = body.ahead_by ?? 0;

  // When did master move on from the site's commit? Not the date of the oldest
  // commit it lacks: a branch can hold commits from days ago and merge a minute
  // ago. Master's own steps are its first-parent chain; the step right after
  // the site's commit is the first merge the site lacks, and its committer date
  // is when it landed. The list endpoint carries parents without the files.
  let list;
  try {
    const r = await fetchImpl(`https://api.github.com/repos/${repo}/commits?sha=${BRANCH}&per_page=100`, { headers, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) return { state: "error", commit, behindBy, message: `GitHub HTTP ${r.status}` };
    list = await r.json();
  } catch (e) {
    return { state: "error", commit, behindBy, message: String(e?.cause?.code || e?.name || e) };
  }
  const since = landedAfter(list, commit);
  // Not reached in the last 100 commits: master has long moved on.
  const lagMs = since ? Math.max(0, now - Date.parse(since)) : null;
  const stale = lagMs === null || lagMs >= maxLagMs;
  return { state: stale ? "stale" : "current", commit, behindBy, since, lagMs };
}

/**
 * Walk master's first parents from its head down to `commit`; the step just
 * above it is the first one the site lacks. Its committer date, or null when
 * `commit` is not on the chain within the list.
 */
export function landedAfter(list, commit) {
  const bySha = new Map(list.map((c) => [c.sha, c]));
  let cur = list[0];
  let above = null;
  while (cur) {
    if (cur.sha.startsWith(commit)) return above?.commit?.committer?.date ?? null;
    above = cur;
    cur = bySha.get(cur.parents?.[0]?.sha);
  }
  return null;
}
