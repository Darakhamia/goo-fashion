"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Browse card size (G2-20): "large" — 2 a row on a phone, 4 on a laptop;
 *  "small" — 3 and 7, photo only. The choice lives in this browser. */
export type CardSize = "large" | "small";

const KEY = "goo-browse-size";
const listeners = new Set<() => void>();
// Where the choice sits when the browser refuses storage (private mode, blocked
// site data): it then holds until the page closes.
let memory: CardSize | null = null;

function read(): CardSize {
  if (memory) return memory;
  try {
    return window.localStorage.getItem(KEY) === "small" ? "small" : "large";
  } catch {
    return "large";
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) fn(); };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

/** Cards a row per size: below `sm`, from `sm`, from `lg`. The same numbers as
 *  the grid classes (`PIECES_GRID` in BrowseClient): change them together. */
const COLUMNS: Record<CardSize, readonly [number, number, number]> = {
  large: [2, 3, 4],
  small: [3, 5, 7],
};
// Tailwind's `sm` and `lg`.
const SM = "(min-width: 40rem)";
const LG = "(min-width: 64rem)";

function readTier(): number {
  return window.matchMedia(LG).matches ? 2 : window.matchMedia(SM).matches ? 1 : 0;
}

function subscribeTier(fn: () => void) {
  const queries = [window.matchMedia(SM), window.matchMedia(LG)];
  queries.forEach((q) => q.addEventListener("change", fn));
  return () => queries.forEach((q) => q.removeEventListener("change", fn));
}

/** Cards a row in the grid on this screen (G2-136). Null on the server and the
 *  first paint, which don't know the screen; a turned phone or a resized
 *  window updates it. */
export function useGridColumns(size: CardSize): number | null {
  const tier = useSyncExternalStore(subscribeTier, readTier, () => -1);
  return tier < 0 ? null : COLUMNS[size][tier];
}

/** The server and the first paint render "large"; a saved "small" takes over
 *  right after hydration, so the markup never mismatches. */
export function useCardSize(): [CardSize, (size: CardSize) => void] {
  const size = useSyncExternalStore(subscribe, read, () => "large" as CardSize);
  const set = useCallback((next: CardSize) => {
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      memory = next;
    }
    listeners.forEach((fn) => fn());
  }, []);
  return [size, set];
}
