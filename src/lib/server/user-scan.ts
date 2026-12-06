/**
 * The walk over every Clerk user, remembered for a few minutes (G2-59).
 *
 * Clerk cannot count by plan or filter by ban state, so the dashboard, the plan
 * counts on Users and the audience counts on Email each read the whole user
 * list — 500 users per request to Clerk, one request after another. Every
 * visit did it again. Now the first visit walks the list and the next ones,
 * on any of those screens, take its answer for SCAN_TTL_MS.
 *
 * - Two visits at the same moment share one walk: the promise is remembered,
 *   not only its result.
 * - A failed walk is forgotten at once, so the next visit tries again.
 * - An admin's own change to a user (plan, ban, delete) and a plan set by
 *   billing call forgetUserScan, so they show on the next visit. A new
 *   sign-up waits for the timer, or for the dashboard's Refresh.
 *
 * Kept on globalThis: route bundles that import this module share one memory.
 */

export const SCAN_TTL_MS = 5 * 60_000;

type Entry = { at: number; value: Promise<unknown> };
const store = globalThis as typeof globalThis & { __gooUserScan?: Entry | null };

export function cachedUserScan<T>(load: () => Promise<T>, fresh = false): Promise<T> {
  const hit = store.__gooUserScan;
  if (!fresh && hit && Date.now() - hit.at < SCAN_TTL_MS) return hit.value as Promise<T>;
  const value = load();
  const entry: Entry = { at: Date.now(), value };
  store.__gooUserScan = entry;
  value.catch(() => {
    if (store.__gooUserScan === entry) store.__gooUserScan = null;
  });
  return value;
}

/** Drop the remembered walk: the next visit reads Clerk again. */
export function forgetUserScan(): void {
  store.__gooUserScan = null;
}
