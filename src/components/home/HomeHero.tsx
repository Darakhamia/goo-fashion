"use client";

import Link from "next/link";
import Image from "@/components/ui/Image";
import OutfitCollage from "@/components/outfit/OutfitCollage";
import { useOutfitTotalText } from "@/components/outfit/OutfitTotal";
import { shownAmount } from "@/lib/shown-total";
import { formatCount } from "@/lib/price";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useMoneyText } from "@/components/ui/MoneyText";
import { outfitDisplayName } from "@/lib/seo";
import { displayProductName } from "@/lib/product-name";
import type { Outfit } from "@/lib/types";

const DICT = defineDict({
  en: {
    title: "Clothes from many stores, put together into looks.",
    lead: "GOO gathers pieces from many brands in one catalogue. Build an outfit yourself or ask the AI stylist, then buy each piece in its own store.",
    cta: "Build a look",
    browse: "Browse the catalogue",
    ourPick: "Our pick",
    openLook: "Open the look",
    pieces: (n: number) => `${n} piece${n === 1 ? "" : "s"}`,
    stat: {
      pieces: (n: number): string => (n === 1 ? "piece" : "pieces"),
      brands: (n: number): string => (n === 1 ? "brand" : "brands"),
      looks: (n: number): string => (n === 1 ? "look" : "looks"),
    },
    from: "from",
  },
  uk: {
    title: "Одяг з багатьох магазинів, зібраний в образи.",
    lead: "GOO збирає речі багатьох брендів в одному каталозі. Зберіть образ самі або попросіть AI-стиліста, а кожну річ купіть у її магазині.",
    cta: "Зібрати образ",
    browse: "Переглянути каталог",
    ourPick: "Наш вибір",
    openLook: "Відкрити образ",
    pieces: (n: number) => `${n} ${pluralUk(n, "річ", "речі", "речей")}`,
    stat: {
      pieces: (n: number) => pluralUk(n, "річ", "речі", "речей"),
      brands: (n: number) => pluralUk(n, "бренд", "бренди", "брендів"),
      looks: (n: number) => pluralUk(n, "образ", "образи", "образів"),
    },
    from: "від",
  },
});

interface Props {
  look: Outfit | null;
  counts: { pieces: number; brands: number; looks: number };
}

/**
 * The first screen (G2-18, variant Б): what GOO is and one main button on one
 * side, the chosen look ("Our pick", G2-135) on the other half. On a phone the text comes first,
 * so the first screen still says what the site is; the look follows under it.
 */
export default function HomeHero({ look, counts }: Props) {
  const t = useDict(DICT);
  const { locale } = useLocale();
  // Not toLocaleString: that builds an Intl.NumberFormat, 50–65 ms on a phone (G2-164).
  const number = (n: number) => formatCount(n, locale);

  const stats = (
    [
      ["pieces", counts.pieces],
      ["brands", counts.brands],
      ["looks", counts.looks],
    ] as const
  ).filter(([, n]) => n > 0);

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-12 pt-5 pb-10 md:pt-10 md:pb-16 lg:min-h-[calc(100svh-66px)] lg:flex lg:items-center">
      <div className="w-full grid gap-8 lg:grid-cols-2 lg:gap-16 items-center">
        {/* ── What GOO is ── */}
        <div className="max-w-[620px]">
          <h1 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.02em] md:text-[52px] md:leading-[1.04] md:font-bold md:tracking-[-0.035em] xl:text-[64px] text-[var(--foreground)]">
            {t.title}
          </h1>
          <p className="mt-3 md:mt-6 text-[16px] leading-[1.5] md:text-[19px] md:leading-[1.5] text-[var(--foreground-muted)] max-w-[540px]">
            {t.lead}
          </p>

          <div className="mt-6 md:mt-9 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <Link
              href="/builder"
              className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold hover:opacity-85 transition-opacity duration-200 md:h-14 md:px-9 md:text-[16px]"
            >
              {t.cta}
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link
              href="/browse"
              className="inline-flex items-center justify-center h-11 px-3 text-[15px] text-[var(--foreground)] underline-offset-4 hover:underline md:text-[16px]"
            >
              {t.browse}
            </Link>
          </div>

          {stats.length > 0 && (
            <ul className="mt-6 md:mt-12 flex flex-wrap gap-x-6 gap-y-2 md:gap-x-10">
              {stats.map(([key, n]) => (
                <li key={key} className="flex items-baseline gap-1.5">
                  <span className="text-[17px] md:text-[26px] font-semibold tracking-[-0.02em] text-[var(--foreground)] tabular-nums">
                    {number(n)}
                  </span>
                  <span className="text-[14px] md:text-[15px] text-[var(--foreground-muted)]">{t.stat[key](n)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── Our pick ── */}
        {look && <OurPick look={look} />}
      </div>
    </section>
  );
}

function OurPick({ look }: { look: Outfit }) {
  const t = useDict(DICT);
  // The low end of the same total the outfit page prints: its piece rows
  // added up at today's prices and rates (G2-146), not the total stored on
  // the day the look was published.
  const total = useOutfitTotalText(look.items, look.totalPriceMin, look.totalPriceMax);
  const toReader = useMoneyText();
  const name = toReader(outfitDisplayName(look));
  const pieces = look.items.slice(0, 4);
  return (
    <Link
      href={`/outfit/${look.id}`}
      className="group block rounded-2xl bg-[var(--surface)] md:border md:border-[var(--border)] overflow-hidden max-md:rounded-[18px]"
    >
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto]">
        <div className="img-zoom relative aspect-[4/5] sm:aspect-auto sm:min-h-[420px] lg:h-[min(62svh,640px)] bg-white overflow-hidden">
          {look.imageUrl ? (
            <Image
              src={look.imageUrl}
              alt={name}
              fill
              priority
              fetchPriority="high"
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 40vw"
            />
          ) : (
            <OutfitCollage outfit={look} priority sizes="(max-width: 1024px) 100vw, 40vw" />
          )}
          <span className="absolute top-3 left-3 inline-flex items-center h-8 px-3 rounded-full bg-white/85 text-black text-[13px] font-medium backdrop-blur-sm">
            {t.ourPick}
          </span>
        </div>

        {/* The pieces it is made of: the idea of GOO in one glance. */}
        {pieces.length > 1 && (
          <ul className="hidden sm:flex flex-col w-[132px] lg:w-[148px] border-l border-[var(--border)]">
            {pieces.map((item, i) => (
              <li key={`${item.product.id}-${i}`} className="relative flex-1 min-h-0 bg-white border-b border-[var(--border)] last:border-b-0">
                <Image
                  src={item.product.imageUrl}
                  alt={displayProductName(item.product)}
                  fill
                  className="object-contain p-2.5"
                  sizes="150px"
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 p-4 md:px-5 md:py-4">
        <div className="min-w-0">
          <p translate="no" className="text-[16px] md:text-[17px] font-semibold text-[var(--foreground)] truncate">{name}</p>
          <p className="mt-0.5 text-[13px] md:text-[14px] text-[var(--foreground-muted)]">
            {t.pieces(look.items.length)}
            {shownAmount(total.min) > 0 && (
              <>
                {" · "}
                {t.from} {total.min}
              </>
            )}
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center h-11 px-4 rounded-full bg-[var(--fg-overlay-08)] text-[14px] font-medium text-[var(--foreground)] group-hover:opacity-75 transition-opacity duration-200">
          {t.openLook}
        </span>
      </div>
    </Link>
  );
}
