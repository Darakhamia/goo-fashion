"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "@/components/ui/Image";
import Price from "@/components/ui/Price";
import type { OutfitItem } from "@/lib/types";
import { useToUsd } from "@/lib/context/currency-context";
import { useLocale } from "@/lib/context/locale-context";
import { SHOP } from "@/lib/i18n/shop";
import { itemPrice, storeCountText } from "@/lib/price";
import { displayProductName } from "@/lib/product-name";

/** Rows shown before the list has to be opened. */
const COLLAPSED_COUNT = 3;

/**
 * The pieces that make up an outfit.
 *
 * A five- or six-piece look pushes everything under it off the screen, so only
 * the first three rows are shown and the rest sit behind a toggle. Below the
 * threshold there is nothing to hide and no toggle is rendered.
 *
 * Every row is rendered, folded ones included: they are hidden with CSS, not
 * left out of the markup, so the server HTML links to every piece and search
 * engines follow the outfit to all of its products (G2-99).
 */
export default function OutfitPieces({ items }: { items: OutfitItem[] }) {
  const [expanded, setExpanded] = useState(false);
  const toUsd = useToUsd();
  const { locale } = useLocale();
  const uk = locale === "uk";
  const s = SHOP[locale];

  const collapsible = items.length > COLLAPSED_COUNT;
  const folded = collapsible && !expanded;
  const hiddenCount = items.length - COLLAPSED_COUNT;

  return (
    <div>
      <p className="text-[13px] md:text-[10px] md:tracking-[0.18em] md:uppercase md:font-medium text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] mb-2.5 md:mb-6">
        {uk ? "Речі в цьому образі" : "Pieces in this outfit"}
      </p>

      {/* gap, not space-y: a display:none row must not leave a margin behind. */}
      <div className="flex flex-col gap-2">
        {items.map(({ product }, index) => {
          // The price the card and the product page show (lib/price, G2-82).
          const offer = itemPrice(product, toUsd);
          // As the shop window shows it (G2-93).
          const name = displayProductName(product);
          return (
            <Link
              key={product.id}
              href={`/product/${product.id}`}
              className={`group items-center gap-3 md:gap-4 max-md:min-h-16 py-2 pl-2 pr-3 md:p-3 rounded-[14px] md:rounded-xl md:border md:border-[var(--border)] md:hover:border-[var(--foreground-muted)] md:hover:shadow-sm bg-[var(--surface)] md:bg-[var(--background)] md:hover:bg-[var(--surface)] transition-colors duration-200 ${folded && index >= COLLAPSED_COUNT ? "hidden" : "flex"}`}
            >
              <div className="w-12 h-12 shrink-0 overflow-hidden relative bg-white md:bg-[var(--surface)] rounded-[10px] md:rounded-lg">
                <Image
                  src={product.imageUrl}
                  alt={name}
                  fill
                  className="object-cover"
                  sizes="48px"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p translate="no" className="max-md:truncate text-[12px] md:text-[9px] md:tracking-[0.16em] md:uppercase text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] md:mb-0.5">
                  {product.brand}
                </p>
                {/* One line, but two at 1024–1279: the column there is ~200 px
                    and a long name showed less than half (G2-133). */}
                <p translate="no" className="text-sm max-md:font-medium text-[var(--foreground)] truncate lg:max-xl:whitespace-normal lg:max-xl:line-clamp-2">{name}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm max-md:font-semibold text-[var(--foreground)]">
                  {/* One store has one price, so no "From" (G2-145). */}
                  {product.retailers.length > 1 && <>{s.from} </>}<Price amount={offer.amount} currency={offer.currency} />
                </p>
                <p className="text-[11px] md:text-[9px] text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] mt-0.5">
                  {storeCountText(product.retailers.length, locale)}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {collapsible && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-3 w-full flex items-center justify-center gap-2 h-11 md:h-auto md:py-3 rounded-full md:rounded-xl bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] text-[14px] md:text-[10px] md:tracking-[0.16em] md:uppercase font-medium text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:text-[var(--foreground)] md:hover:border-[var(--foreground-muted)] transition-colors duration-200"
        >
          {expanded ? (uk ? "Згорнути" : "Show less") : uk ? `Показати ще ${hiddenCount}` : `Show ${hiddenCount} more`}
          <svg
            width="11"
            height="11"
            viewBox="0 0 12 12"
            fill="none"
            className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
          >
            <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
