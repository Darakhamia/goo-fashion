"use client";

import Link from "next/link";
import ProductCard from "@/components/product/ProductCard";
import OutfitCard from "@/components/outfit/OutfitCard";
import { useDict } from "@/lib/context/locale-context";
import { defineDict } from "@/lib/i18n/locale";
import type { Outfit, Product } from "@/lib/types";

const DICT = defineDict({
  en: {
    newIn: "New in",
    newInLead: "The latest pieces in the catalogue.",
    seeAll: "See all",
    looks: "Looks people build",
    looksLead: "Ready outfits from the community and the AI stylist. Open one to see every piece and where to buy it.",
    allLooks: "All looks",
    noLooks: "No looks yet —",
    buildFirst: "build the first one.",
    how: "How GOO works",
    steps: [
      ["Find pieces", "One catalogue of clothes, shoes and bags from many stores, with prices side by side."],
      ["Put them together", "Build an outfit in the builder, or ask the AI stylist for ideas."],
      ["Buy in the store", "Each piece links to the store that sells it. You pay the store directly."],
    ],
  },
  uk: {
    newIn: "Новинки",
    newInLead: "Найсвіжіші речі в каталозі.",
    seeAll: "Усі",
    looks: "Образи, які збирають люди",
    looksLead: "Готові образи від спільноти й AI-стиліста. Відкрийте будь-який, щоб побачити всі речі й де їх купити.",
    allLooks: "Усі образи",
    noLooks: "Образів ще немає —",
    buildFirst: "зберіть перший.",
    how: "Як працює GOO",
    steps: [
      ["Знайдіть речі", "Один каталог одягу, взуття й сумок з багатьох магазинів, ціни поруч."],
      ["Зберіть образ", "У конструкторі самі або з ідеями від AI-стиліста."],
      ["Купіть у магазині", "Кожна річ веде в магазин, що її продає. Платите магазину напряму."],
    ],
  },
});

function SectionHead({ title, lead, href, linkLabel }: { title: string; lead?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4 md:mb-7">
      <div className="min-w-0">
        <h2 className="text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] md:text-[36px] md:leading-[1.1] md:font-bold md:tracking-[-0.03em] text-[var(--foreground)]">
          {title}
        </h2>
        {lead && (
          <p className="mt-1 md:mt-2 max-w-[560px] text-[14px] leading-[1.45] md:text-[16px] text-[var(--foreground-muted)]">{lead}</p>
        )}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="shrink-0 inline-flex items-center h-11 px-3 -mr-3 text-[15px] text-[var(--foreground)] underline-offset-4 hover:underline"
        >
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

/** "New in": a sideways rail on a phone, one row of six on a laptop. */
export function NewInRail({ products }: { products: Product[] }) {
  const t = useDict(DICT);
  if (products.length === 0) return null;
  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-12 py-8 md:py-14">
      <SectionHead title={t.newIn} lead={t.newInLead} href="/browse" linkLabel={t.seeAll} />
      <ul className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 scroll-px-4 md:mx-0 md:px-0 md:grid md:grid-cols-4 lg:grid-cols-6 md:gap-4 md:overflow-visible">
        {products.map((p, i) => (
          <li
            key={p.id}
            className={`w-[44%] shrink-0 snap-start md:w-auto ${i >= 8 ? "md:hidden" : i >= 6 ? "lg:hidden" : ""}`}
          >
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Looks people build": two in a row on a phone, four on a laptop. */
export function HomeLooks({ outfits }: { outfits: Outfit[] }) {
  const t = useDict(DICT);
  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-12 py-8 md:py-14">
      <SectionHead title={t.looks} lead={t.looksLead} href="/browse?view=outfits" linkLabel={t.allLooks} />
      {outfits.length > 0 ? (
        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {outfits.map((o) => (
            <li key={o.id} className="min-w-0">
              <OutfitCard outfit={o} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-12 text-center text-[15px] text-[var(--foreground-muted)]">
          {t.noLooks}{" "}
          <Link href="/builder" className="underline underline-offset-4 text-[var(--foreground)]">
            {t.buildFirst}
          </Link>
        </p>
      )}
    </section>
  );
}

/** Three steps in plain words, for whoever still wonders what the site does. */
export function HowGooWorks() {
  const t = useDict(DICT);
  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-12 py-8 md:py-14 mb-4 md:mb-8">
      <SectionHead title={t.how} />
      <ol className="grid gap-3 md:grid-cols-3 md:gap-4">
        {t.steps.map(([title, text], i) => (
          <li key={title} className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 md:p-7 max-md:rounded-[18px]">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--fg-overlay-08)] text-[14px] font-semibold text-[var(--foreground)] tabular-nums">
              {i + 1}
            </span>
            <p className="mt-4 text-[17px] md:text-[19px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">{title}</p>
            <p className="mt-1.5 text-[14px] md:text-[15px] leading-[1.5] text-[var(--foreground-muted)]">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
