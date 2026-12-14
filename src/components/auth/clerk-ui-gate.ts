/**
 * Keeps Clerk's window code off the page until someone needs a Clerk window
 * (G2-103, docs/wiki/auth-users.md).
 *
 * Clerk JS is two parts: the core (`clerk.browser.js`, ~90 KB), which knows
 * whether the visitor is signed in, and the UI — the sign-in and sign-up
 * windows, the profile — in chunks of ~215 KB (`ui-common`, `vendors`,
 * `framework`, `subscriptionDetails`). The core loads the UI only on the first
 * `ensureMounted()`. Nothing on our pages shows a Clerk window by itself, yet
 * every visitor got the UI: ClerkProvider calls `__unstable__updateProps` on
 * mount (appearance and options; @clerk/clerk-react 5.61, `useLoadedIsomorphicClerk`),
 * and Clerk JS answers that call by mounting its UI to pass the props on.
 *
 * Here that call is held back until the first window or Clerk component opens,
 * or until the page is done and the browser idle (`preloadClerkUiWhenIdle`).
 * Held props are kept (the latest `appearance` and the latest `options`, each
 * replaced whole — Clerk JS lays `options` over its load options on every call
 * anyway) and passed on at that moment, so
 * the UI gets the same props as before, only later. They carry nothing the
 * core does not already have: no appearance on our provider, and the options
 * it was loaded with.
 *
 * A guest's core is held back as well (G2-162, public/clerk-deferred.js):
 * releasing the hold here also asks for the core, so the first window, the
 * forms on /login and /register, and the idle preload below bring it in.
 *
 * If a Clerk update renames these calls, the hold simply does not engage and
 * the UI loads on every page again, as before G2-103 — nothing breaks.
 * `scripts/guest-console-check.mjs` fails when the code comes during the first
 * 4 s after `load`.
 */

import { loadClerkNow } from "./clerk-client";

type UpdateProps = (props: Record<string, unknown>) => Promise<unknown>;

interface Gate {
  released: boolean;
  held: Record<string, unknown> | null;
  pass: UpdateProps;
}

const gates = new WeakMap<object, Gate>();

// The calls that put Clerk UI on screen: openSignIn, openSignUp,
// openUserProfile, mountSignIn (the <SignIn> component), mountUserButton,
// __internal_openReverification, … Matched by name so a window Clerk adds
// later releases the hold too, instead of opening without its props.
const OPENS_UI = /^(open|mount|__internal_open|__internal_mount)[A-Z]/;

/**
 * Starts holding back `__unstable__updateProps` on the client from `useClerk()`.
 * Call it while rendering a component inside ClerkProvider: the provider's
 * call comes from its effect, which runs after every child has rendered.
 * Safe to call on every render.
 */
export function holdClerkUi(clerk: unknown): void {
  if (typeof window === "undefined" || !clerk || typeof clerk !== "object") return;
  if (gates.has(clerk)) return;
  const target = clerk as Record<string, unknown>;
  const update = target.__unstable__updateProps;
  if (typeof update !== "function") return;

  const gate: Gate = {
    released: false,
    held: null,
    pass: (props) => (update as UpdateProps).call(clerk, props),
  };
  gates.set(clerk, gate);

  target.__unstable__updateProps = (props: Record<string, unknown>) => {
    if (gate.released) return gate.pass(props);
    gate.held = { ...gate.held, ...props };
    return Promise.resolve();
  };

  for (const key of Object.keys(target)) {
    const fn = target[key];
    if (!OPENS_UI.test(key) || typeof fn !== "function") continue;
    target[key] = (...args: unknown[]) => {
      releaseClerkUi(clerk);
      return (fn as (...a: unknown[]) => unknown).apply(clerk, args);
    };
  }
}

/**
 * Lets Clerk load its UI and passes on the held props. Call it before anything
 * that must reach the UI first — the sign-up reason line goes through
 * `__unstable__updateProps` before the window opens.
 */
export function releaseClerkUi(clerk: unknown): void {
  // The windows need the core first; for a guest it is held back too (G2-162).
  loadClerkNow();
  if (!clerk || typeof clerk !== "object") return;
  const gate = gates.get(clerk);
  if (!gate || gate.released) return;
  gate.released = true;
  const held = gate.held;
  gate.held = null;
  if (held) void gate.pass(held).catch(() => {});
}

// How long after `load` the window code may start loading on its own.
const PRELOAD_AFTER_LOAD_MS = 4000;

/**
 * Loads the core and the window code ahead of the first click, once the page is done:
 * at least 4 s after `load`, when the browser is idle, and not under Data
 * Saver. The first screen and its photos never share the connection with
 * Clerk, and the sign-up window — the key conversion moment (G2-24) — still
 * opens at once on the first tap. Nothing is shown: Clerk only mounts its
 * empty window root. Returns a cleanup for an effect.
 */
export function preloadClerkUiWhenIdle(clerk: unknown): () => void {
  if (typeof window === "undefined") return () => {};
  const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return () => {};

  let timer: ReturnType<typeof setTimeout> | undefined;
  let idle: number | undefined;
  const go = () => releaseClerkUi(clerk);
  const schedule = () => {
    timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(go, { timeout: 5000 });
      else go();
    }, PRELOAD_AFTER_LOAD_MS);
  };

  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });

  return () => {
    window.removeEventListener("load", schedule);
    if (timer !== undefined) clearTimeout(timer);
    if (idle !== undefined && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
  };
}
