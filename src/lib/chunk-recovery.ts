/**
 * Recovery from a build mismatch (G2-161).
 *
 * After a deploy, a page of one build can ask for script or CSS files of
 * another: a tab opened before the deploy loads a lazy piece of the old build
 * that the new server no longer has, or, while Coolify swaps containers, the
 * HTML comes from one container and its files from the other. The file
 * answers 404, the browser runtime throws ChunkLoadError, and the visitor saw
 * a white "Application error" screen (incident 13.12).
 *
 * A reload fixes it: it fetches the HTML and the files of one build. So the
 * first such failure reloads the page by itself; a second one within
 * RELOAD_WINDOW_MS shows the error screen instead, so a build that is really
 * broken cannot loop. The guard lives in sessionStorage — per tab, survives
 * the reload.
 *
 * Two places call it:
 * - CHUNK_RECOVERY_SCRIPT, inline in <head> (layout.tsx): sees a failed
 *   `/_next/static` file and a lazy import that never resolved, even when
 *   React itself did not load;
 * - error.tsx and global-error.tsx: an error that reached a boundary.
 *
 * Offline is left alone: a reload would only swap the page for the browser's
 * "no internet" screen. error.tsx shows its own "No connection" text (G2-140).
 */

const STORAGE_KEY = "goo-chunk-reload";
const RELOAD_WINDOW_MS = 60_000;

/**
 * Messages of a script or CSS piece that failed to load: webpack
 * ("ChunkLoadError", "Loading chunk 12 failed", "Loading CSS chunk"),
 * Turbopack ("Failed to load chunk /_next/static/…"), and native dynamic
 * import in Chrome, Safari and Firefox.
 */
const CHUNK_ERROR_SOURCE =
  "ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module";

const CHUNK_ERROR = new RegExp(CHUNK_ERROR_SOURCE, "i");

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return CHUNK_ERROR.test(`${String(name ?? "")} ${String(message ?? "")}`);
}

/**
 * Reload the page unless this tab already reloaded for the same reason in the
 * last minute. Returns true when a reload has started — the caller then shows
 * nothing new. Without sessionStorage (blocked, private mode in old Safari)
 * it never reloads: a loop is worse than the error screen.
 */
export function reloadOnceForChunkError(): boolean {
  if (typeof window === "undefined") return false;
  if (!navigator.onLine) return false;
  try {
    const last = Number(sessionStorage.getItem(STORAGE_KEY) || 0);
    if (Date.now() - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * The same logic as above, as a plain script for <head>: it has to work
 * before — and without — the app's own bundle. Kept in ES5, no imports.
 *
 * - `error` in the capture phase: a <script> or <link rel=stylesheet> from
 *   `/_next/static/` that failed to load (no bubbling, hence capture);
 * - `unhandledrejection`: a lazy import that failed outside any boundary.
 *
 * The key is spelled out (= STORAGE_KEY): `npm run cookie:check` reads the
 * keys written in code from their literal text, and /cookie names this one.
 */
export const CHUNK_RECOVERY_SCRIPT = `(function(){var W=${RELOAD_WINDOW_MS},R=new RegExp(${JSON.stringify(CHUNK_ERROR_SOURCE)},"i");function go(){try{if(!navigator.onLine)return;var l=Number(sessionStorage.getItem("goo-chunk-reload")||0);if(Date.now()-l<W)return;sessionStorage.setItem("goo-chunk-reload",String(Date.now()))}catch(e){return}location.reload()}addEventListener("error",function(e){var t=e.target;if(t&&t!==window&&(t.tagName==="SCRIPT"||(t.tagName==="LINK"&&t.rel==="stylesheet"))){var u=t.src||t.href||"";if(u.indexOf("/_next/static/")>=0)go()}},true);addEventListener("unhandledrejection",function(e){var r=e.reason;if(r&&R.test(String(r.name)+" "+String(r.message)))go()})})()`;
