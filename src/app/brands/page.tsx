import type { Metadata } from "next";
import Link from "next/link";
import { allLandings, catalogueCounts } from "@/lib/server/landing";
import { formatCount } from "@/lib/price";
import { pageMetadata } from "@/lib/seo";
import ByLocale from "@/components/i18n/ByLocale";
import { pluralUk } from "@/lib/i18n/locale";

// Regenerated at most every five minutes, like the brand pages it lists.
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "All Brands: Compare Prices Across Stores",
  description:
    "Every brand in the GOO catalog, A to Z, with how many pieces of each — compare prices across stores and buy from the original retailer.",
  path: "/brands",
});

/**
 * A letter's list: a column of links on desktop, a card of 44px rows with
 * hairlines between them on a phone. `*:` styles each row, `[&_a]:` the link and
 * `[&_span]:` its count.
 */
const LIST = [
  "space-y-2 max-md:space-y-0 max-md:rounded-2xl max-md:bg-[var(--surface)] max-md:px-4",
  "*:max-md:not-first:shadow-[inset_0_1px_0_var(--border)]",
  "[&_a]:text-sm [&_a]:text-[var(--foreground-muted)] [&_a]:hover:text-[var(--foreground)] [&_a]:transition-colors [&_a]:duration-150",
  "[&_a]:max-md:flex [&_a]:max-md:h-11 [&_a]:max-md:items-center [&_a]:max-md:justify-between [&_a]:max-md:text-base [&_a]:max-md:text-[var(--foreground)]",
  "[&_span]:ml-2 [&_span]:text-[var(--foreground-subtle)]",
].join(" ");

/** First letter for the A–Z index; digits and symbols share "#". */
function letterOf(name: string): string {
  const first = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

/** Every brand page, A to Z — the hub the brand pages hang from. */
export default async function BrandsPage() {
  const [landings, counts] = await Promise.all([allLandings(), catalogueCounts()]);
  const brands = landings
    .filter((l) => l.kind === "brand")
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));

  const byLetter = new Map<string, typeof brands>();
  for (const b of brands) {
    const letter = letterOf(b.name);
    byLetter.set(letter, [...(byLetter.get(letter) ?? []), b]);
  }

  return (
    <div className="min-h-screen">
      <section className="max-w-[1440px] mx-auto px-5 md:px-12 pt-6 md:pt-24 pb-8 md:pb-16">
        <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-4 max-md:hidden">
          <ByLocale en="Brands" uk="Бренди" />
        </p>
        <h1 className="text-5xl md:text-6xl font-black uppercase text-[var(--foreground)] leading-[1.05] max-md:text-[28px] max-md:font-semibold max-md:normal-case max-md:leading-[1.15]">
          <ByLocale en="All brands" uk="Усі бренди" />
        </h1>
        <p className="mt-4 text-sm text-[var(--foreground-muted)] max-w-sm max-md:mt-1.5 max-md:text-[15px]">
          {/* Rendered in English on the server; the Ukrainian is swapped in after mount (G2-177). */}
          <ByLocale
            en={`${formatCount(counts.brands, "en")} brands in the catalog, A to Z.`}
            uk={`${formatCount(counts.brands, "uk")} ${pluralUk(counts.brands, "бренд", "бренди", "брендів")} у каталозі, від A до Z.`}
          />
        </p>
      </section>

      <section className="border-t border-[var(--border)]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-8 md:py-20">
          <div className="columns-1 sm:columns-2 lg:columns-4 gap-12">
            {[...byLetter.entries()].map(([letter, list]) => (
              <div key={letter} className="break-inside-avoid mb-8 max-md:mb-5">
                <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-3 max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
                  {letter}
                </p>
                {/* Each row's look is set once on the list, not on every one of
                    the ~500 links: the class went into the HTML and again into
                    the page's data, and was most of the page (G2-143). */}
                <ul className={LIST}>
                  {list.map((brand) => (
                    <li key={brand.path}>
                      <Link href={brand.path} translate="no">
                        {brand.name}
                        <span>{brand.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
