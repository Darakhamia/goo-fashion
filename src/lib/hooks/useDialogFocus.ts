"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), summary';

/** Shown on screen: not `display:none`, not inside a hidden parent. */
function isVisible(el: HTMLElement) {
  return el.getClientRects().length > 0;
}

function focusables(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => isVisible(el) && !el.closest("[inert]"),
  );
}

interface DialogFocusOptions {
  /** The panel. Several refs when the same panel has a phone and a desktop root: the one on screen is used. */
  containers: RefObject<HTMLElement | null>[];
  /** Where focus lands on open. Default: the first focusable element, else the panel itself. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Called on Escape, unless something inside already used the key (`preventDefault`). */
  onEscape?: () => void;
  /** Keep Tab inside the panel (modal panels). Default true. */
  trap?: boolean;
  /**
   * Other parts of the page Tab may still visit while the panel is open, in
   * page order with the panel — the header above the phone menu, whose close
   * and bag buttons belong to the menu (G2-117). Everything else stays out.
   */
  alsoReachable?: RefObject<HTMLElement | null>[];
}

/**
 * Keyboard and screen-reader behaviour of a panel (G2-101): on open, focus
 * moves inside; Tab and Shift+Tab stay inside; Escape closes; on close, focus
 * goes back to the button that opened it, so the visitor carries on from where
 * they were instead of starting again from the top of the page.
 *
 * Focus is returned in the effect cleanup, the moment `open` turns false, not
 * when the panel leaves the DOM: a panel playing its exit (useOverlayPresence)
 * would otherwise drop focus into `<body>` when it unmounts.
 */
export function useDialogFocus(open: boolean, { containers, initialFocus, onEscape, trap = true, alsoReachable }: DialogFocusOptions) {
  // Latest values without re-running the effect: a new `onEscape` arrow on
  // every render must not count as a fresh open and steal focus again.
  const onEscapeRef = useRef(onEscape);
  const containersRef = useRef(containers);
  const initialRef = useRef(initialFocus);
  const alsoRef = useRef(alsoReachable);
  useEffect(() => {
    onEscapeRef.current = onEscape;
    containersRef.current = containers;
    initialRef.current = initialFocus;
    alsoRef.current = alsoReachable;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const openedAt = window.location.href;
    const panel = () => containersRef.current.map((r) => r.current).find((el): el is HTMLElement => !!el && isVisible(el)) ?? null;

    // The panel may mount in this same commit; wait a frame so it has a box.
    const raf = requestAnimationFrame(() => {
      const root = panel();
      if (!root || root.contains(document.activeElement)) return;
      const wanted = initialRef.current?.current;
      const target = (wanted && root.contains(wanted) && isVisible(wanted) ? wanted : null) ?? focusables(root)[0] ?? root;
      if (target === root && !root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!e.defaultPrevented && onEscapeRef.current) {
          e.preventDefault();
          onEscapeRef.current();
        }
        return;
      }
      if (e.key !== "Tab" || !trap) return;
      const root = panel();
      if (!root) return;
      const roots = [
        ...(alsoRef.current ?? []).map((r) => r.current).filter((el): el is HTMLElement => !!el && isVisible(el)),
        root,
      ];
      const items = roots
        .flatMap(focusables)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      if (items.length === 0) {
        e.preventDefault();
        root.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!roots.some((r) => r.contains(active))) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && (active === first || active === root)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      // Give focus back only if it is still ours to give: inside the panel or
      // lost to <body>. A click elsewhere on the page keeps its own focus, and
      // a link inside the panel that led to another page starts that page fresh.
      if (window.location.href !== openedAt) return;
      const active = document.activeElement;
      const root = panel();
      const also = (alsoRef.current ?? []).map((r) => r.current);
      const ours =
        !active || active === document.body || [root, ...also].some((el) => !!el && el.contains(active));
      if (ours && opener && opener.isConnected && isVisible(opener)) opener.focus({ preventScroll: true });
    };
  }, [open, trap]);
}
