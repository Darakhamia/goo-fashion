import { cleanCommit, compareWithMaster } from "@/lib/deploy-lag.mjs";

/*
 * Which commit this running site is built from (G2-75), and whether master has
 * moved on without it.
 *
 * - SOURCE_COMMIT: Coolify sets it in every container it starts, to the commit
 *   of that deployment. A stuck deploy leaves the old container, with the old
 *   value — exactly what we want to see.
 * - GOO_BUILD_COMMIT: written into the build by next.config.ts (SOURCE_COMMIT
 *   or GITHUB_SHA at build time, else `git rev-parse HEAD`). For builds outside
 *   Coolify: CI, a local `next build`.
 */
export function siteCommit(): string | null {
  return cleanCommit(process.env.SOURCE_COMMIT) ?? cleanCommit(process.env.GOO_BUILD_COMMIT);
}

export type DeployLag = {
  state: "current" | "stale" | "unknown_commit" | "not_master" | "no_commit" | "error";
  commit: string | null;
  behindBy?: number;
  since?: string | null;
  lagMs?: number | null;
  message?: string;
};

/** GitHub allows 60 unauthenticated requests an hour; the dashboard asks at most every 10 minutes. */
const TTL_MS = 10 * 60_000;
let cached: { at: number; value: DeployLag } | null = null;

export async function deployLagCached(fresh = false): Promise<DeployLag> {
  if (!fresh && cached && Date.now() - cached.at < TTL_MS) return cached.value;
  const value = (await compareWithMaster(siteCommit())) as DeployLag;
  // A GitHub hiccup is not remembered: the next visit asks again.
  if (value.state !== "error") cached = { at: Date.now(), value };
  return value;
}
