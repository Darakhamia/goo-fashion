"use client";

import { useMemo } from "react";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { itemPriceRange, priceRangeText, type PricedItem } from "@/lib/price";
import { shownTotal } from "@/lib/shown-total";

/**
 * An outfit's total as the reader sees it: the prices its piece rows print,
 * added up (lib/price, G2-82; lib/shown-total, G2-129). Each row is rounded on
 * its own, so the total adds the rounded rows — "$64 + $130 + $214" reads
 * "$408", not "$407". The low end adds every piece's cheapest store (what the
 * rows print), the high end its dearest. The stored total was summed on the
 * day the look was published, at that day's rates, and drifted from the rows
 * under it; it stands only when there are no pieces to add up.
 */
export function useOutfitTotalText(
  items: { product: PricedItem & { priceMax?: number } }[],
  storedMin: number,
  storedMax: number,
): { min: string; max: string; single: boolean; text: string } {
  const toUsd = useToUsd();
  const { formatPrice, currency } = useCurrency();
  const { a, b } = useMemo(() => {
    if (!items.length) return { a: formatPrice(storedMin), b: formatPrice(storedMax) };
    const ranges = items.map((it) => itemPriceRange(it.product, toUsd));
    return {
      a: shownTotal(ranges.map((r) => r.min), formatPrice, currency),
      b: shownTotal(ranges.map((r) => r.max), formatPrice, currency),
    };
  }, [items, toUsd, formatPrice, currency, storedMin, storedMax]);
  const text = priceRangeText(a, b);
  return { min: a, max: b, single: text === a, text };
}

/**
 * The total on the outfit page: "$916 — $1,319", the second end muted; one
 * price when both ends print the same.
 */
export default function OutfitTotal({
  items,
  storedMin,
  storedMax,
}: {
  items: { product: PricedItem & { priceMax?: number } }[];
  storedMin: number;
  storedMax: number;
}) {
  const t = useOutfitTotalText(items, storedMin, storedMax);
  return (
    <>
      {t.min}
      {!t.single && (
        <span className="text-base text-[var(--foreground-muted)]"> — {t.max}</span>
      )}
    </>
  );
}
