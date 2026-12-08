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
