"use client";

import { useMemo } from "react";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { priceRangeText, totalUsdRange, type PricedItem } from "@/lib/price";

/**
 * An outfit's total, in dollars: the sum of the very prices its piece rows
 * print (lib/price, G2-82). The stored total was summed on the day the look was
 * published, at that day's rates, and drifted from the rows under it. With no
 * pieces to add up, the stored total stands.
 */
export function useOutfitTotal(
  items: { product: PricedItem & { priceMax?: number } }[],
  stored: { min: number; max: number },
): { min: number; max: number } {
  const toUsd = useToUsd();
  return useMemo(
    () => (items.length ? totalUsdRange(items.map((it) => it.product), toUsd) : stored),
    [items, toUsd, stored],
  );
}

/** Both ends formatted for the reader; equal ends come back as one price. */
export function useOutfitTotalText(
  items: { product: PricedItem & { priceMax?: number } }[],
  storedMin: number,
  storedMax: number,
): { min: string; max: string; single: boolean; text: string } {
  const stored = useMemo(() => ({ min: storedMin, max: storedMax }), [storedMin, storedMax]);
  const { min, max } = useOutfitTotal(items, stored);
  const { formatPrice } = useCurrency();
  const a = formatPrice(min);
  const b = formatPrice(max);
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
