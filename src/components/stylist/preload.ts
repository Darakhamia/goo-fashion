"use client";

/**
 * The stylist window's code is fetched on the first open (G2-164). To hide that
 * wait, the buttons that open it start the download as soon as the visitor
 * shows the intent: the pointer comes over the button, a finger touches it, or
 * the keyboard focuses it. `next/dynamic` in ConditionalSiteLayout imports the
 * same module, so the open then finds it ready. Not on idle: the module's code
 * would run during the page's start-up — the work this task took out of it.
 */
let started: Promise<unknown> | null = null;

export function preloadStylistDrawer(): void {
  started ??= import("./StylistDrawer").catch(() => {
    started = null; // offline: try again on the next intent
  });
}

/** Spread on a button that opens the stylist. */
export const stylistIntent = {
  onPointerEnter: preloadStylistDrawer,
  onPointerDown: preloadStylistDrawer,
  onFocus: preloadStylistDrawer,
} as const;
