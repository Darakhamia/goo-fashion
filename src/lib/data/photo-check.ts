/**
 * Which outside photos are gone (G2-85).
 *
 * Almost every catalogue photo lives in our own storage. A few hundred still
 * point at a shop's CDN, and a shop deletes a photo when it drops the piece:
 * on 2026-12-10 three of them answered 404, and each was a blank tile on
 * /c/tops and in the builder. The storefront hides a piece whose only photo is
 * gone; to know which those are, outside photos are checked in the background
 * now and then, never while a page waits.
 *
 * Only a 404 or 410 counts as gone. A timeout, a 403 or a 5xx says nothing
 * about the photo, so such a piece stays visible and is checked again later.
 */
import { shouldOptimizeImage } from "@/lib/image";

/** How long one answer is trusted. */
const CHECK_TTL_MS = 6 * 60 * 60 * 1000;
/** Photos checked at once, so a check never floods one shop. */
const CONCURRENCY = 6;
const TIMEOUT_MS = 8_000;

type PhotoState = { gone: boolean; at: number };
type CheckStore = { states: Map<string, PhotoState>; running: boolean };

// On globalThis for the same reason as the catalogue cache (lib/data/db):
// pages and route handlers are bundled separately and would each check.
const KEY = Symbol.for("goo.photo-check");
function store(): CheckStore {
  const g = globalThis as { [KEY]?: CheckStore };
  return (g[KEY] ??= { states: new Map(), running: false });
}

/** Whether a photo URL was found gone at its last check. */
export function isPhotoGone(url: string): boolean {
  return store().states.get(url)?.gone === true;
}

/** Outside photos: on a shop's host, not ours (lib/image's own hosts). */
function isOutside(url: string): boolean {
  return /^https?:\/\//.test(url) && !shouldOptimizeImage(url);
}

async function check(url: string): Promise<PhotoState | null> {
  const ask = async (method: "HEAD" | "GET") => {
    const res = await fetch(url, {
      method,
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Shops' CDNs answer a browser-shaped request (lib/server/storage).
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GOO photo check)", Accept: "image/*" },
    });
    if (method === "GET") void res.body?.cancel();
    return res.status;
  };
  try {
    let status = await ask("HEAD");
    // Some CDNs do not answer HEAD at all; GET is the honest question then.
    if (status === 405 || status === 501) status = await ask("GET");
    if (status === 404 || status === 410) return { gone: true, at: Date.now() };
    if (status >= 200 && status < 400) return { gone: false, at: Date.now() };
    return null;
  } catch {
    return null;
  }
}

/**
 * Checks, in the background, the outside photos not checked in the last
 * hours. Returns at once; `isPhotoGone` sees the answers as they come in, and
 * `onChange` is called once at the end when any piece changed state.
 */
export function checkOutsidePhotos(urls: Iterable<string>, onChange?: () => void): void {
  // Not while the site is being built: the check is for the running site.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const s = store();
  if (s.running) return;
  const now = Date.now();
  const due = [...new Set(urls)].filter((u) => {
    if (!isOutside(u)) return false;
    const st = s.states.get(u);
    return !st || now - st.at > CHECK_TTL_MS;
  });
  if (due.length === 0) return;

  s.running = true;
  let changed = false;
  let next = 0;
  const worker = async () => {
    while (next < due.length) {
      const url = due[next++];
      const answer = await check(url);
      if (!answer) continue;
      if ((s.states.get(url)?.gone ?? false) !== answer.gone) changed = true;
      s.states.set(url, answer);
    }
  };
  void Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, worker)).finally(() => {
    s.running = false;
    if (changed) onChange?.();
  });
}
