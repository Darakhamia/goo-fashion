"use client";

import Link from "next/link";
import { useCart } from "@/lib/context/cart-context";
import { useCurrency } from "@/lib/context/currency-context";
import { useDict } from "@/lib/context/locale-context";
import { BagEmpty, CART, OpenAllPanel, StoreGroups, StoreGroupsPhone, StoreRunBar, cartTotalText, resetOpened, useCartStores } from "@/components/cart/CartPanel";

/**
 * The bag by store (G2-22, Давид 06.12 — вариант А): each store is a numbered
 * step, opened by its own link and checked off, so the buyer reaches every
 * store of a look without a pop-up blocker in the way. The sidebar (desktop)
 * and the sticky strip (phone) say how many stores are opened and open the
 * next one. Phone recipes: docs/wiki/design-system.md §12.
 */
export function CartView() {
  const t = useDict(CART);
  const { cartItems, hydrated, removeFromCart, clearCart } = useCart();
  const { formatPrice, currency } = useCurrency();

  const rows = useCartStores(cartItems, hydrated);
  const count = cartItems.length;
  const total = cartTotalText(cartItems, formatPrice, currency);
  const clearAll = () => { clearCart(); resetOpened(); };

  return (
    <div className="min-h-screen">
      <div className="max-w-[1440px] mx-auto px-3 md:px-12">
        <div className="px-1 pt-5 mb-4 md:px-0 md:pt-16 md:mb-10">
          <p className="hidden md:block text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-3">
            {t.pageEyebrow}
          </p>
          {/* Desktop keeps the -0.015em the size rule gave text-4xl (§12.13, tracking trap). */}
          {/* Where focus lands when the last piece is removed (G2-137). */}
          <h1 data-bag-heading tabIndex={-1} className="outline-none! text-2xl font-semibold tracking-[-0.015em] md:text-5xl md:font-black md:uppercase text-[var(--foreground)]">
            {t.pageTitle}
          </h1>
        </div>

        {/* The cart lives in localStorage, so the list is unknown until the
            provider has read it. Until then the server's markup stays: the
            empty bag, or — when page.tsx's script found pieces and marked
            <html data-bag="full"> — placeholders, so a full bag is never
            called empty. The empty bag comes first and keeps its place, so
            once the bag is read and empty React keeps the same nodes (G2-122). */}
        {(!hydrated || count === 0) && (
          <div className={hydrated ? undefined : "[[data-bag=full]_&]:hidden"}>
          {/* Phone: the empty state on a plaque (§12.12) */}
          <div className="md:hidden mb-8 rounded-2xl bg-[var(--surface)] px-6 py-12">
            <BagEmpty headingLevel={2} />
          </div>
          <div className="hidden md:block py-20 px-8 text-center bg-[var(--surface)] rounded-2xl border border-[var(--border)] mb-24">
            <h2 className="text-2xl font-bold text-[var(--foreground)] mb-2">{t.emptyTitle}</h2>
            <p className="text-sm text-[var(--foreground-muted)] mb-8">
              {t.emptyText}
            </p>
            <Link href="/browse"
              className="inline-block text-xs tracking-[0.14em] uppercase font-medium text-[var(--background)] bg-[var(--foreground)] px-8 py-4 rounded-xl hover:opacity-80 transition-opacity duration-200">
              {t.browseCatalog}
            </Link>
          </div>
          </div>
        )}
        {!hydrated && (
          <ul aria-hidden="true" className="hidden [[data-bag=full]_&]:flex flex-col gap-2 max-w-[720px] pb-24">
            {[0, 1, 2].map(i => (
              <li key={i} className="h-[116px] md:h-[85px] rounded-2xl md:rounded-xl md:border md:border-[var(--border)] bg-[var(--surface)] animate-pulse" />
            ))}
          </ul>
        )}
        {hydrated && count > 0 && (
          <>
          {/* Phone: the progress strip sticks under the header, one plaque per store below it */}
          <div className="md:hidden flex flex-col gap-2.5 pb-8">
            <StoreRunBar items={rows} />
            <StoreGroupsPhone items={rows} onRemove={removeFromCart} />
            <div className="rounded-2xl bg-[var(--surface)] px-4 py-4">
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] text-[var(--foreground-muted)]">{t.totalPieces(count)}</span>
                <span className="text-[18px] font-semibold text-[var(--foreground)]">{total}</span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[var(--foreground-muted)]">
                {t.shipping}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href="/browse"
                className="flex-1 h-12 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-center text-[15px] font-medium text-[var(--foreground)]">
                {t.keepShopping}
              </Link>
              <button onClick={clearAll}
                className="flex-1 h-12 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-center text-[15px] font-medium text-[var(--foreground)]">
                {t.clearBag}
              </button>
            </div>
          </div>
          <div className="hidden md:grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 pb-24 max-w-[1120px]">
            <StoreGroups items={rows} onRemove={removeFromCart} />

            <aside className="flex flex-col gap-4 h-fit lg:sticky lg:top-24">
              <OpenAllPanel items={rows} />

              <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">
                    {t.totalItems(count)}
                  </p>
                  <p className="text-[22px] font-bold text-[var(--foreground)]">{total}</p>
                </div>
                <p className="text-[11px] text-[var(--foreground-muted)] leading-relaxed mt-2">
                  {t.shipping}
                </p>
                <div className="flex items-center gap-2 mt-4">
                  <Link href="/browse"
                    className="flex-1 h-10 rounded-xl border border-[var(--border)] flex items-center justify-center gap-1.5 text-[12px] font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors">
                    {t.keepShopping}
                  </Link>
                  <button onClick={clearAll}
                    className="flex-1 h-10 rounded-xl border border-[var(--border)] flex items-center justify-center gap-1.5 text-[12px] font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors">
                    {t.clearBag}
                  </button>
                </div>
              </div>
            </aside>
          </div>
          </>
        )}
      </div>
    </div>
  );
}
