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
import { Resolver } from "node:dns/promises";
import { shouldOptimizeImage } from "@/lib/image";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

/** How long one answer is trusted. */
const CHECK_TTL_MS = 6 * 60 * 60 * 1000;
/**
 * One photo at a time. Each request starts with a DNS lookup, and Node runs
 * those on its small shared thread pool (4 threads): six at once against hosts
 * that answer slowly held every other request of the server for 3.5 s (the
 * speed check of G2-85's first version). A check is not in a hurry.
 */
const CONCURRENCY = 1;
/** The first check waits until the server has settled after a read. */
const START_DELAY_MS = 30_000;
const TIMEOUT_MS = 8_000;

type PhotoState = { gone: boolean; at: number };
type CheckStore = { states: Map<string, PhotoState>; running: boolean; saved?: Promise<void> };

// On globalThis for the same reason as the catalogue cache (lib/data/db):
// pages and route handlers are bundled separately and would each check.
const KEY = Symbol.for("goo.photo-check");
function store(): CheckStore {
  const g = globalThis as { [KEY]?: CheckStore };
  return (g[KEY] ??= { states: new Map(), running: false });
}

/** How long a process waits at start for the saved answers before going on without them. */
const LOAD_TIMEOUT_MS = 3_000;

/**
 * The answers kept in the database (migration 053, G2-125), read once per
 * server process. They lived only in memory: after each deploy the site
 * counted the pieces with a deleted photo again until the background check
 * came round to them, and the pages cached meanwhile kept that count (/c/tops
 * 3,578 against the catalogue's 3,575 on 12.12). A read that fails or takes
 * too long — no table yet, the database away — leaves the old behaviour.
 *
 * Await it before asking `isPhotoGone` about a list that is about to be shown
 * or counted (the catalogue read, the category pages).
 */
export function photoChecksReady(): Promise<void> {
  const s = store();
  s.saved ??= loadSaved(s);
  return s.saved;
}

async function loadSaved(s: CheckStore): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const read = (async () => {
    const { data, error } = await supabase!.from("photo_checks").select("url, checked_at").eq("gone", true);
    if (error) throw new Error(error.message);
    for (const row of (data ?? []) as { url: string; checked_at: string }[]) {
      const at = Date.parse(row.checked_at) || Date.now();
      // A check this process has already made is newer.
      if (!s.states.has(row.url)) s.states.set(row.url, { gone: true, at });
    }
  })().catch((e: unknown) => {
    console.warn("[photo-check] saved answers not read:", e instanceof Error ? e.message : e);
  });
  // A slow read still fills the answers in when it comes; the page goes on.
  const late = new Promise<void>((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS).unref?.());
  await Promise.race([read, late]);
}

/** Keeps an answer that changed, so the next process starts from it. */
function save(url: string, state: PhotoState): void {
  if (!isSupabaseConfigured || !supabase) return;
  void supabase
    .from("photo_checks")
    .upsert({ url, gone: state.gone, checked_at: new Date(state.at).toISOString() })
    .then(({ error }) => {
      if (error) console.warn("[photo-check] answer not saved:", error.message);
    });
}

/** Whether a photo URL was found gone at its last check. */
export function isPhotoGone(url: string): boolean {
  return store().states.get(url)?.gone === true;
}

/** Every photo URL found gone at its last check (G2-125: the category pages' counts). */
export function gonePhotoUrls(): string[] {
  return [...store().states].filter(([, st]) => st.gone).map(([url]) => url);
}

/**
 * Outside photos: on a shop's host, not ours (lib/image's own hosts), and a
 * host that can exist on the internet ("https://store/x.jpg" cannot).
 */
function isOutside(url: string): boolean {
  if (!/^https?:\/\//.test(url) || shouldOptimizeImage(url)) return false;
  try {
    const host = new URL(url).hostname;
    return host.includes(".") && host !== "localhost" && !/^[\d.]+$/.test(host);
  } catch {
    return false;
  }
}

/**
 * Whether a host resolves, asked of c-ares (`Resolver`), which does not use the
 * thread pool; `fetch` then finds the answer quickly. A host that does not
 * resolve in time is not asked at all.
 */
const resolver = new Resolver({ timeout: 3_000, tries: 1 });
async function resolves(host: string): Promise<boolean> {
  try {
    const [v4, v6] = await Promise.allSettled([resolver.resolve4(host), resolver.resolve6(host)]);
    return (v4.status === "fulfilled" && v4.value.length > 0) || (v6.status === "fulfilled" && v6.value.length > 0);
  } catch {
    return false;
  }
}

async function check(url: string): Promise<PhotoState | null> {
  if (!(await resolves(new URL(url).hostname))) return null;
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
      if ((s.states.get(url)?.gone ?? false) !== answer.gone) {
        changed = true;
        save(url, answer);
      }
      s.states.set(url, answer);
    }
  };
  const timer = setTimeout(() => {
    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, worker)).finally(() => {
      s.running = false;
      if (changed) onChange?.();
    });
  }, START_DELAY_MS);
  // Never what keeps the process alive (a build, a script).
  timer.unref?.();
}
