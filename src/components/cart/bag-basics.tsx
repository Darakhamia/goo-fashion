"use client";

/**
 * The few bag pieces the header needs before the bag is opened: the close icon,
 * the total and the stores lookup. Everything shown inside the bag lives in
 * `CartPanel.tsx`, which the header loads only when the bag opens (G2-156), so
 * these stay out of it to keep that module off every page's first load.
 */

import { useEffect, useState } from "react";
import type { CartItem, CartRetailer } from "@/lib/context/cart-context";
import type { Product } from "@/lib/types";
import { toCartRetailers } from "@/lib/cart-item";
import { shownTotal, type FormatPrice } from "@/lib/shown-total";

/* Inline SVG only — the project ships no icon library (docs/wiki/design-system.md §5.3). */

export function CloseIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M1.5 1.5L10.5 10.5M10.5 1.5L1.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * A cart's total as printed under its rows: each row's printed price added up
 * (G2-129), so "$64 + $130 + $214" totals "$408", never "$407".
 */
export function cartTotalText(items: CartItem[], format: FormatPrice, display: string) {
  return shownTotal(items.map((item) => ({ amount: item.price, currency: item.currency })), format, display);
}

/**
 * Fills in the stores of pieces saved before the cart kept them — one request
 * for the whole cart, answered from the CDN for five minutes, so an existing
 * cart offers a choice of stores without being emptied and refilled first.
 *
 * `enabled` keeps the request tied to the cart actually being on screen: the
 * header mounts on every page, and a closed drawer has nothing to ask about.
 */
export function useCartStores(items: CartItem[], enabled = true): CartItem[] {
  const [fetched, setFetched] = useState<Record<string, CartRetailer[]>>({});

  // `ids=` resolves at most 24, which is also more pieces than a cart holds.
  const missing = enabled
    ? items.filter((item) => !item.retailers && !(item.id in fetched)).map((item) => item.id).slice(0, 24)
    : [];
  const key = missing.join(",");

  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetch(`/api/products?ids=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((products: Product[]) => {
        if (!alive || !Array.isArray(products)) return;
        // Every id asked for is recorded, found or not, so a piece the catalog
        // no longer carries is not re-requested on each render.
        const next: Record<string, CartRetailer[]> = {};
        for (const id of key.split(",")) next[id] = [];
        for (const product of products) next[product.id] = toCartRetailers(product.retailers);
        setFetched((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [key]);

  return items.map((item) =>
    item.retailers || !fetched[item.id]?.length ? item : { ...item, retailers: fetched[item.id] },
  );
}
