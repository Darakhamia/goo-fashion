"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};

/**
 * False on the server and during hydration, true from the render right after.
 *
 * For markup that depends on something the server cannot know and that may
 * already be known by the time React hydrates — above all Clerk's signed-in
 * state. Clerk's script loads on its own; when it wins the race with
 * hydration, `<SignedOut>` and `useUser()` answer on the very first client
 * render, the HTML from the server (which never knows) no longer matches and
 * React throws #418 and redraws the whole page (G2-69). Gate such markup with
 * this hook: the first client render then always matches the server.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  );
}
