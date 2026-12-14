"use client";

/**
 * Clerk's "who is signed in" hooks for the browser, as Clerk's own, except
 * that a guest is shown as signed out before Clerk's core has loaded
 * (G2-162, docs/wiki/auth-users.md).
 *
 * The core (clerk.browser.js) no longer loads for every visitor: a guest gets
 * it on the first sign-in or sign-up window, or once the page is done and the
 * browser is idle (public/clerk-deferred.js). Until then Clerk's hooks answer
 * "not loaded yet", and the header would hold back its Sign in button for
 * seconds. A visitor without a Clerk session cookie cannot turn out to be
 * signed in, so these hooks answer "loaded, signed out" for them, exactly
 * what Clerk says once it loads. A visitor with the cookie waits for Clerk
 * as before; it loads for them at once.
 *
 * Client code takes `useUser`, `useAuth`, `SignedIn` and `SignedOut` from
 * here, not from `@clerk/nextjs`. `useClerk` and Clerk's components (`SignIn`,
 * `SignUp`) still come from `@clerk/nextjs`: they work before the core loads
 * and ask for it themselves (clerk-ui-gate.ts).
 *
 * The answer stays "signed out" during hydration, as on the server (G2-69):
 * the first client render must match the server HTML.
 */

import { useAuth as useClerkAuth, useUser as useClerkUser } from "@clerk/nextjs";
import { useHydrated } from "@/lib/hooks/useHydrated";

/**
 * Whether the browser holds a Clerk session: Clerk keeps `__client_uat`
 * (or `__client_uat_<suffix>`) at the time of sign-in, and at 0 or absent
 * when signed out. Same test as public/clerk-deferred.js.
 */
export function hasClerkSession(): boolean {
  if (typeof document === "undefined") return false;
  return /(?:^|;\s*)__client_uat(?:_[^=;]*)?=([1-9][0-9]*)/.test(document.cookie);
}

let guestCache: boolean | undefined;
/** A guest whose Clerk is held back: no session cookie on the first look. */
function heldGuest(): boolean {
  if (typeof document === "undefined") return false;
  guestCache ??= !hasClerkSession();
  return guestCache;
}

type UseUser = ReturnType<typeof useClerkUser>;
type UseAuth = ReturnType<typeof useClerkAuth>;

const GUEST_USER = { isLoaded: true, isSignedIn: false, user: null } as UseUser;

export function useUser(): UseUser {
  const real = useClerkUser();
  const hydrated = useHydrated();
  return hydrated && !real.isLoaded && heldGuest() ? GUEST_USER : real;
}

export function useAuth(): UseAuth {
  const real = useClerkAuth();
  const hydrated = useHydrated();
  if (!(hydrated && !real.isLoaded && heldGuest())) return real;
  return {
    ...real,
    isLoaded: true,
    isSignedIn: false,
    userId: null,
    sessionId: null,
    sessionClaims: null,
    actor: null,
    orgId: null,
    orgRole: null,
    orgSlug: null,
    has: () => false,
  } as UseAuth;
}

/**
 * Clerk's `<SignedIn>`: shows its children only to a signed-in visitor, and
 * not before hydration is over — the server never knows who is signed in
 * (#418, G2-69).
 */
export function SignedIn({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  return useHydrated() && isLoaded && isSignedIn ? children : null;
}

/** Clerk's `<SignedOut>`: shows its children once it is sure no one is signed in, after hydration. */
export function SignedOut({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  return useHydrated() && isLoaded && !isSignedIn ? children : null;
}

/**
 * Asks for Clerk's core now: public/clerk-deferred.js loads it at once.
 * Safe to call any number of times, and before that file has run.
 */
export function loadClerkNow(): void {
  if (typeof window === "undefined") return;
  const w = window as { __gooClerk?: { now: () => void }; __gooClerkWanted?: boolean };
  if (w.__gooClerk) w.__gooClerk.now();
  else w.__gooClerkWanted = true;
}
