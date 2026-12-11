"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLikes } from "@/lib/context/likes-context";
import { useDict } from "@/lib/context/locale-context";
import { fetchProductsByIds } from "@/lib/products-by-ids";
import { loadLocalLooks, syncLooks, type SavedLook } from "@/lib/looks-storage";
import type { Product } from "@/lib/types";
import { DICT, PLAQUE, PRIMARY } from "./dict";

/*
 * «My looks» and «My pieces» on «My GOO» (G2-23). Давид 06.12: the looks are
 * small squares, 6 in a row on a laptop and 3 on a phone, with no names. The
 * full lists with every action stay on /saved; here is a glance and a way in.
 */

/** Two rows on a laptop, two on a phone. */
const SHOW = 12;
const GRID = "grid grid-cols-3 md:grid-cols-6 gap-1.5 md:gap-3";
// Phones show the first six (two rows of three).
const CELL = "relative aspect-square rounded-xl overflow-hidden bg-[var(--surface)] max-md:[&:nth-child(n+7)]:hidden";

export function ShelfHeader({ id, title, count, href }: { id: string; title: string; count: string | null; href: string | null }) {
  const t = useDict(DICT);
  return (
    <div className="flex items-end justify-between gap-3 mb-3 md:mb-4">
      <div className="min-w-0">
        <h2 id={`${id}-title`} className="text-[20px] md:text-2xl font-semibold tracking-[-0.015em] text-[var(--foreground)]">{title}</h2>
        {count && <p className="text-[13px] text-[var(--foreground-muted)] mt-0.5">{count}</p>}
      </div>
      {href && (
        <Link href={href} className="h-11 px-3 -mr-3 inline-flex items-center gap-1 text-[14px] font-medium text-[var(--foreground)] hover:opacity-70 transition-opacity shrink-0">
          {t.all}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </Link>
      )}
    </div>
  );
}

function Empty({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return (
    <div className={`${PLAQUE} px-6 py-10 text-center`}>
      <p className="text-[17px] font-semibold text-[var(--foreground)]">{title}</p>
      <p className="mt-1.5 text-[14px] text-[var(--foreground-muted)]">{text}</p>
      <Link href={href} className={`${PRIMARY} mt-5 h-11`}>{action}</Link>
    </div>
  );
}

function Skeleton() {
  return (
    <div className={GRID} aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className={`${CELL} animate-pulse`} />)}
    </div>
  );
}

/** A look's square: its generated picture, or up to four of its pieces. */
function LookThumb({ look }: { look: SavedLook }) {
  if (look.generatedImage) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={look.generatedImage} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />;
  }
  const pics = look.pieces.map((p) => p.imageUrl).filter((u): u is string => !!u).slice(0, 4);
  if (pics.length === 0) return null;
  return (
    <div className={`absolute inset-0 grid gap-px bg-[var(--border)] ${pics.length === 1 ? "" : "grid-cols-2"} ${pics.length > 2 ? "grid-rows-2" : ""}`}>
      {pics.map((src, i) => (
        // Product photos sit on white, as everywhere in the catalog.
        <div key={i} className={`relative bg-white ${pics.length === 3 && i === 0 ? "row-span-2" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-contain p-1" />
        </div>
      ))}
    </div>
  );
}

export function MyLooks({ isLoggedIn }: { isLoggedIn: boolean }) {
  const t = useDict(DICT);
  const [looks, setLooks] = useState<SavedLook[] | null>(null);

  useEffect(() => {
    let alive = true;
    // This browser's copy merged with the account's — the same merge /saved does.
    syncLooks(isLoggedIn)
      .then((l) => { if (alive) setLooks(l); })
      .catch(() => { if (alive) setLooks(loadLocalLooks()); });
    return () => { alive = false; };
  }, [isLoggedIn]);

  return (
    <section id="looks" aria-labelledby="looks-title" className="scroll-mt-28">
      <ShelfHeader id="looks" title={t.nav.looks} count={looks && looks.length ? t.looksCount(looks.length) : null} href={looks && looks.length ? "/saved?tab=looks" : null} />
      {looks === null ? (
        <Skeleton />
      ) : looks.length === 0 ? (
        <Empty title={t.noLooksTitle} text={t.noLooksText} href="/builder" action={t.openBuilder} />
      ) : (
        <ul className={GRID}>
          {looks.slice(0, SHOW).map((look, i) => (
            <li key={look.id} className={CELL}>
              <Link
                href={`/builder?editId=${encodeURIComponent(look.id)}`}
                aria-label={look.name ? undefined : t.openLook(i + 1)}
                className="absolute inset-0 block hover:opacity-90 transition-opacity"
              >
                <LookThumb look={look} />
                {/* A named look is read by its name: hidden text, so the name keeps `translate="no"`. */}
                {look.name && (
                  <span className="sr-only">
                    {t.openLookNamed}<span translate="no">{look.name}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function MyPieces() {
  const t = useDict(DICT);
  const { likedProducts } = useLikes();
  // Newest likes first.
  const ids = likedProducts.slice(-SHOW).reverse();
  const key = ids.join(",");
  const [answer, setAnswer] = useState<{ key: string; products: Product[] | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetchProductsByIds(key.split(","))
      .then((list) => {
        if (!alive) return;
        const byId = new Map(list.map((p) => [p.id, p]));
        setAnswer({ key, products: key.split(",").map((id) => byId.get(id)).filter((p): p is Product => !!p) });
      })
      .catch(() => { if (alive) setAnswer({ key, products: null }); });
    return () => { alive = false; };
  }, [key]);

  const total = likedProducts.length;
  const mine = answer && answer.key === key ? answer : null;

  return (
    <section id="pieces" aria-labelledby="pieces-title" className="scroll-mt-28">
      <ShelfHeader id="pieces" title={t.nav.pieces} count={total ? t.piecesCount(total) : null} href={total ? "/saved" : null} />
      {total === 0 ? (
        <Empty title={t.noPiecesTitle} text={t.noPiecesText} href="/browse" action={t.openBrowse} />
      ) : !mine ? (
        <Skeleton />
      ) : mine.products === null ? (
        <p className={`${PLAQUE} px-5 py-6 text-[14px] text-[var(--foreground-muted)]`} role="alert">{t.loadError}</p>
      ) : (
        <ul className={GRID}>
          {mine.products.map((p) => (
            <li key={p.id} className={`${CELL} bg-white`}>
              <Link href={`/product/${p.id}`} className="absolute inset-0 block hover:opacity-90 transition-opacity">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.imageUrl} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-contain p-2" />
                {/* Read by its brand and name, which stay as the store writes them. */}
                <span className="sr-only" translate="no">{p.brand} {p.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
