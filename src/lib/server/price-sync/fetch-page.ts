/**
 * Downloading a store's product page for the price check (G2-74).
 *
 * As an ordinary browser would ask for it, through `fetchPublicUrl` (every
 * redirect hop checked against our own network). Bounded in time and size.
 * A store that turns us away — 403, 429, a bot wall — is "blocked", which the
 * run counts per store and stops asking after a few in a row: GOAT, Farfetch,
 * Ralph Lauren and Hellstars refused the cloud in G2-36.
 */
import { fetchPublicUrl } from "@/lib/server/parser/fetch";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const TIMEOUT_MS = 20_000;
/**
 * A product page is rarely over 2 MB. The body is read as a stream and cut
 * at this many bytes, so a page that never ends cannot fill the server's
 * memory; what the price needs (JSON-LD, meta tags) is inside it.
 */
const MAX_BYTES = 3_000_000;

/** The body as text, at most `max` bytes of it; the rest is not downloaded. */
async function readCapped(res: Response, max: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (size < max) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
    }
  } finally {
    // Stops the download of whatever is left; a no-op once the body has ended.
    await reader.cancel().catch(() => {});
  }
  const all = new Uint8Array(Math.min(size, max));
  let at = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.byteLength, all.byteLength - at));
    all.set(part, at);
    at += part.byteLength;
    if (at >= all.byteLength) break;
  }
  return new TextDecoder().decode(all);
}

export type PageFetch =
  | { ok: true; status: number; body: string }
  /** blocked: the store refused us (bot wall, 403, 429). gone: 404/410 — the product left the store. */
  | { ok: false; kind: "blocked" | "gone" | "error"; status: number; reason: string };

/**
 * Markers of a bot wall answered with 200. Only what a wall page itself says:
 * a normal page carries the same vendors' scripts (Cloudflare's
 * /cdn-cgi/challenge-platform/, DataDome's tag) and must not count as one.
 */
const WALL = /<title>\s*(just a moment|attention required|access denied|verifying your connection)|id="cf-chl-|px-captcha|geo\.captcha-delivery\.com\/captcha/i;

export async function fetchStorePage(url: string, accept: "html" | "json" = "html"): Promise<PageFetch> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchPublicUrl(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": UA,
        "Accept-Language": "en-US,en;q=0.9",
        Accept:
          accept === "json"
            ? "application/json,text/plain;q=0.9,*/*;q=0.5"
            : "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    // Not read on failure: let the connection go.
    if (!res.ok) await res.body?.cancel().catch(() => {});
    if (res.status === 404 || res.status === 410) {
      return { ok: false, kind: "gone", status: res.status, reason: `HTTP ${res.status}` };
    }
    if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 503) {
      return { ok: false, kind: "blocked", status: res.status, reason: `HTTP ${res.status}` };
    }
    if (!res.ok) return { ok: false, kind: "error", status: res.status, reason: `HTTP ${res.status}` };
    const body = await readCapped(res, MAX_BYTES);
    if (accept === "html" && WALL.test(body.slice(0, 20_000))) {
      return { ok: false, kind: "blocked", status: res.status, reason: "bot wall" };
    }
    return { ok: true, status: res.status, body };
  } catch (err) {
    const reason = ctrl.signal.aborted ? "timeout" : err instanceof Error ? err.message.slice(0, 160) : "fetch failed";
    return { ok: false, kind: "error", status: 0, reason };
  } finally {
    clearTimeout(timer);
  }
}
