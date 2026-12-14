import type { Metadata } from "next";
import { socialImageUrl } from "@/lib/image";
import Link from "next/link";
import ProductCard from "@/components/product/ProductCard";
import Breadcrumbs, { type Crumb } from "@/components/ui/Breadcrumbs";
import JsonLd from "@/components/seo/JsonLd";
import ByLocale from "@/components/i18n/ByLocale";
import { absoluteUrl, breadcrumbJsonLd, clipText, pageMetadata } from "@/lib/seo";
import { pluralUk } from "@/lib/i18n/locale";
import { formatCount } from "@/lib/price";
import { displayProductName } from "@/lib/product-name";
import { toListProduct } from "@/lib/data/list-product";
import type { Product } from "@/lib/types";
import { LANDING_MAX_PRODUCTS, landingPagePath, type Landing, type LandingCopy, type LandingLink } from "@/lib/server/landing";

/**
 * The row of links to neighbouring pages, each a pill. The pill's look is set
 * once on the list (`[&_a]:`) instead of on each of the ~45 links: the class
 * went into the HTML and again into the page's data (G2-143).
 */
const CHIPS = [
  "flex flex-wrap gap-2",
  "[&_a]:max-md:relative [&_a]:max-md:after:absolute [&_a]:max-md:after:inset-x-0 [&_a]:max-md:after:-inset-y-1",
  "[&_a]:inline-flex [&_a]:items-center [&_a]:gap-1.5 [&_a]:h-9 [&_a]:md:h-auto [&_a]:px-3.5 [&_a]:md:px-3 [&_a]:md:py-1.5 [&_a]:rounded-full",
  "[&_a]:bg-[var(--fg-overlay-08)] [&_a]:md:bg-transparent [&_a]:md:border [&_a]:md:border-[var(--border)]",
  "[&_a]:text-[13px] [&_a]:md:text-[11px] [&_a]:text-[var(--foreground)] [&_a]:md:text-[var(--foreground-muted)]",
  "[&_a]:md:hover:text-[var(--foreground)] [&_a]:md:hover:border-[var(--foreground-muted)] [&_a]:transition-colors [&_a]:duration-200",
].join(" ");

interface ShellProps {
  path: string;
  copy: LandingCopy;
  /** Small caps above the heading, from md: "Brand", "Category". */
  eyebrow: string;
  /** The eyebrow in Ukrainian (G2-84). */
  eyebrowUk?: string;
  crumbs: Crumb[];
  /** `titleUk` and each link's `nameUk`: the Ukrainian version (G2-84). */
  related: { title: string; titleUk?: string; links: LandingLink[] }[];
  /** What the page lists, for its ItemList markup. */
  items: { url: string; name: string }[];
  /** The catalogue view with the same items, and what the link says. */
  browseHref: string;
  browseLabel: string;
  browseLabelUk?: string;
  /** The grid of cards. */
  children: React.ReactNode;
  /** Links to the other pages of the list, under the grid (G2-97). */
  pager?: React.ReactNode;
}

/**
 * The frame every landing page shares: heading, a paragraph about what is
 * here, links to the neighbouring pages, the cards and a way on into the
 * catalogue. Server-rendered throughout, so the
 * list is in the HTML a crawler reads.
 */
/** Cards in the grid's first row at its widest (`lg:grid-cols-4`). They load
 *  with priority, as on /browse, because one of them is the page's LCP (G2-166). */
export const LANDING_FIRST_ROW = 4;

export function LandingShell({
  path,
  copy,
  eyebrow,
  eyebrowUk,
  crumbs,
  related,
  items,
  browseHref,
  browseLabel,
  browseLabelUk,
  children,
  pager,
}: ShellProps) {
  // The server renders English; the visitor's language takes over after load
  // (G2-84). Each text with a Ukrainian version goes through ByLocale.
  const tr = (en: string, uk?: string) => (uk && uk !== en ? <ByLocale en={en} uk={uk} /> : en);
  const collection = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: copy.title,
    description: copy.intro,
    url: absoluteUrl(path),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: absoluteUrl(item.url),
        name: item.name,
      })),
    },
  };
  const breadcrumb = breadcrumbJsonLd(
    crumbs.map((c) => ({ name: c.label, ...(c.href ? { url: absoluteUrl(c.href) } : {}) })),
  );

  return (
    <div className="min-h-screen">
      <JsonLd data={[collection, breadcrumb]} />
      <div className="max-w-[1440px] mx-auto px-3 md:px-12">
        {/* Phones go back with the header's back button; the trail is desktop's. */}
        <div className="hidden md:block">
          <Breadcrumbs items={crumbs} />
        </div>

        <header className="px-1 md:px-0 pt-4 md:pt-12 max-w-2xl">
          <p className="hidden md:block text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-3">
            {tr(eyebrow, eyebrowUk)}
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.015em] md:text-5xl md:font-black md:uppercase md:tracking-[-0.022em] text-[var(--foreground)]">
            {tr(copy.heading, copy.uk?.heading)}
          </h1>
          <p className="mt-2 md:mt-4 text-[15px] leading-[1.5] md:text-sm md:leading-relaxed text-[var(--foreground-muted)]">
            {tr(copy.intro, copy.uk?.intro)}
          </p>
        </header>

        {/* Named by its visible title, which follows the language (G2-105). */}
        {related.map((section, i) => (
          <nav key={section.title} aria-labelledby={`related-${i}`} className="mt-5 md:mt-8 px-1 md:px-0">
            <p id={`related-${i}`} className="text-[15px] md:text-[10px] font-semibold md:font-medium md:tracking-[0.18em] md:uppercase text-[var(--foreground)] md:text-[var(--foreground-subtle)] mb-2 md:mb-3">
              {tr(section.title, section.titleUk)}
            </p>
            <ul className={CHIPS}>
              {section.links.map((link) => (
                <li key={link.path}>
                  <Link href={link.path}>
                    {/* No Ukrainian name: a brand or a line — a name, not words (G2-110). */}
                    {link.nameUk ? tr(link.name, link.nameUk) : <span translate="no">{link.name}</span>}
                    {link.count > 0 && <span className="text-[var(--foreground-subtle)]">{link.count}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        {/* The cards' hover shadow is set once here, for every cell, rather
            than on a frame around each of the 96 (G2-143): the frame's class
            went into the HTML and again into the page's data. */}
        <div className="mt-5 md:mt-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 *:hover:shadow-md *:transition-colors *:duration-200">
          {children}
        </div>

        {pager}

        <div className="mt-6 md:mt-10 md:pb-16 px-1 md:px-0">
          <Link
            href={browseHref}
            className="inline-flex items-center h-11 md:h-auto text-[14px] md:text-sm text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:text-[var(--foreground)] underline underline-offset-4 transition-colors duration-200"
          >
            {tr(browseLabel, browseLabelUk)}
          </Link>
        </div>
      </div>
    </div>
  );
}

interface Props {
  page: Landing;
  copy: LandingCopy;
  eyebrow: string;
  eyebrowUk?: string;
  crumbs: Crumb[];
  related: { title: string; titleUk?: string; links: LandingLink[] }[];
}

/**
 * The tags of page `page.pageNo` of a landing. Each page is its own canonical
 * (`/brands/x?page=2`) with "Page 2" in its title, so a results page tells
 * them apart; the first page keeps the address without a number.
 */
export function landingMetadata(page: Landing, copy: LandingCopy): Metadata {
  const n = page.pageNo;
  const cover = page.cover;
  // og:image in a format the networks show (G2-130); none → the site card.
  const coverImage = socialImageUrl(cover?.imageUrl);
  return pageMetadata({
    title: n > 1 ? `${copy.title} — Page ${n}` : copy.title,
    description: clipText(n > 1 ? `Page ${n} of ${page.pages}. ${copy.intro}` : copy.intro),
    path: landingPagePath(page.path, n),
    noindex: !page.indexable,
    ...(cover && coverImage ? { images: [{ url: coverImage, alt: `${page.name} — ${cover.name}` }] } : {}),
  });
}

/**
 * The page numbers a row shows: all of them up to seven, else the first, the
 * last and the current with its neighbours; -1 is a gap ("…").
 */
function pageSlots(page: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, -1, total];
  if (page >= total - 3) return [1, -1, total - 4, total - 3, total - 2, total - 1, total];
  return [1, -1, page - 1, page, page + 1, -1, total];
}

/**
 * Links to the other pages of a landing — the catalogue's row of page numbers
 * (/browse), as real links a crawler follows. Every product of the landing is
 * two clicks from its first page (G2-97).
 */
function LandingPager({ page }: { page: Landing }) {
  const { pageNo, pages, path, count } = page;
  if (pages <= 1) return null;
  const href = (n: number) => landingPagePath(path, n);
  // Pages follow the database's rows and the count the cards (G2-125): the
  // last page may start past the count by the few pieces hidden before it.
  const to = Math.min(count, pageNo * LANDING_MAX_PRODUCTS);
  const from = Math.min((pageNo - 1) * LANDING_MAX_PRODUCTS + 1, to);
  const arrow =
    "w-11 h-11 md:w-8 md:h-8 flex items-center justify-center text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:text-[var(--foreground)] transition-colors";
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-1 md:gap-4 pt-3 md:pt-8 md:pb-2 md:border-t md:border-[var(--border)] mt-4 md:mt-10">
      <span className="order-last sm:order-none text-[13px] md:text-[10px] md:tracking-[0.14em] md:uppercase text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)]">
        <ByLocale en={`Showing ${from}–${to} of ${count} pieces`} uk={`${from}–${to} з ${formatCount(count, "uk")}`} />
      </span>
      {/* The labels are text, not aria-label, so they follow the language (G2-105). */}
      <span id="landing-pages" hidden><ByLocale en="Pages" uk="Сторінки" /></span>
      <nav aria-labelledby="landing-pages" className="flex flex-wrap items-center justify-center gap-1 max-w-full">
        {pageNo > 1 ? (
          <Link href={href(pageNo - 1)} rel="prev" className={arrow}>
            <span className="sr-only"><ByLocale en="Previous page" uk="Попередня сторінка" /></span>
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none" aria-hidden="true"><path d="M6 1L1 5.5L6 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </Link>
        ) : (
          <span aria-hidden="true" className={`${arrow} opacity-30`}>
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none"><path d="M6 1L1 5.5L6 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        )}
        {pageSlots(pageNo, pages).map((n, i) =>
          n === -1 ? (
            <span key={`gap-${i}`} aria-hidden="true" className="w-6 md:w-8 h-11 md:h-8 flex items-center justify-center text-[13px] md:text-[9px] text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)]">…</span>
          ) : n === pageNo ? (
            <span
              key={n}
              aria-current="page"
              className="w-11 h-11 md:w-8 md:h-8 rounded-full md:rounded-lg flex items-center justify-center text-[14px] md:text-[10px] md:tracking-[0.08em] font-semibold md:font-normal bg-[var(--foreground)] text-[var(--background)]"
            >
              {n}
            </span>
          ) : (
            <Link
              key={n}
              href={href(n)}
              className="w-11 h-11 md:w-8 md:h-8 rounded-full md:rounded-lg flex items-center justify-center text-[14px] md:text-[10px] md:tracking-[0.08em] text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:text-[var(--foreground)] transition-colors duration-150"
            >
              {n}
            </Link>
          ),
        )}
        {pageNo < pages ? (
          <Link href={href(pageNo + 1)} rel="next" className={arrow}>
            <span className="sr-only"><ByLocale en="Next page" uk="Наступна сторінка" /></span>
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none" aria-hidden="true"><path d="M1 1L6 5.5L1 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </Link>
        ) : (
          <span aria-hidden="true" className={`${arrow} opacity-30`}>
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none"><path d="M1 1L6 5.5L1 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        )}
      </nav>
    </div>
  );
}

/**
 * A product as a landing card gets it: only what the card draws and what its
 * bag button puts in the bag (G2-143). The card is a client component, so
 * every prop is written into the page a second time, as data; the whole row —
 * a description of up to 5,000 characters, every photo, sizes, styles,
 * timestamps — made a page of 96 cards weigh over a megabyte. The product page
 * reads its product in full on its own.
 *
 * On top of the catalogue list's cut (`toListProduct`: no description or
 * sizes, four photos — the ones a hover cycles through) this drops what a card
 * never reads: the stores' ratings, the colour variants' names, prices and
 * photos (the card counts them), `imageUrl` when it is the first photo, and
 * every `undefined` key — each one is written out in the page's data as
 * "$undefined".
 */
function cardProduct(p: Product): Product {
  const list = toListProduct(p);
  const card: Product = {
    id: list.id,
    name: list.name,
    brand: list.brand,
    category: list.category,
    subcategory: list.subcategory,
    description: "",
    // The card shows `images`; the same address again is ~120 bytes a card.
    imageUrl: list.images[0] === list.imageUrl ? "" : list.imageUrl,
    images: list.images,
    colors: list.colors,
    sizes: [],
    material: "",
    retailers: list.retailers.map((r) => ({
      name: r.name,
      url: r.url,
      price: r.price,
      currency: r.currency,
      availability: r.availability,
      isOfficial: r.isOfficial,
    })),
    priceMin: list.priceMin,
    priceMax: list.priceMax,
    currency: list.currency,
    isNew: list.isNew,
    isSaved: false,
    styleKeywords: [],
    // The card only counts a piece's other colours: their ids are enough.
    variants: list.variants?.map((v) => ({
      id: v.id, name: "", colorName: "", colorHex: "", priceMin: 0, priceMax: 0, imageUrl: "", images: [], sizes: [],
    })),
    cropData: list.cropData,
    bgColor: list.bgColor,
  };
  for (const key of Object.keys(card) as (keyof Product)[]) {
    if (card[key] === undefined) delete card[key];
  }
  return card;
}

/**
 * A landing page of products: a brand, a category, a brand's kind of thing.
 * One page of them — `LANDING_MAX_PRODUCTS` — with links to the others.
 */
export default function LandingView({ page, copy, eyebrow, eyebrowUk, crumbs, related }: Props) {
  const shown = page.products;
  const many = page.pages > 1;

  return (
    <LandingShell
      path={landingPagePath(page.path, page.pageNo)}
      copy={copy}
      eyebrow={eyebrow}
      eyebrowUk={eyebrowUk}
      crumbs={crumbs}
      related={related}
      items={shown.map((p) => ({ url: `/product/${p.id}`, name: displayProductName(p) }))}
      browseHref={page.browseHref}
      browseLabel={many ? `See all ${page.count} in the catalog` : "Filter and sort in the catalog"}
      browseLabelUk={
        many
          ? `Усі ${page.count} ${pluralUk(page.count, "річ", "речі", "речей")} у каталозі`
          : "Фільтри й сортування в каталозі"
      }
      pager={<LandingPager page={page} />}
    >
      {shown.map((product, i) => (
        <ProductCard key={product.id} product={cardProduct(product)} priority={i < LANDING_FIRST_ROW} />
      ))}
    </LandingShell>
  );
}
