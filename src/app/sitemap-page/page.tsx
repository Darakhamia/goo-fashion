import type { Metadata } from "next";
import Link from "next/link";
import { getAllOutfits, getAllBlogPosts } from "@/lib/data/db";
import { withTimeout } from "@/lib/server/with-timeout";
import { allLandings, catalogueCounts } from "@/lib/server/landing";
import { formatCount } from "@/lib/price";
import { outfitLandingsFrom } from "@/lib/server/outfit-landing";
import { outfitDisplayName, pageMetadata } from "@/lib/seo";
import MoneyText from "@/components/ui/MoneyText";
import { FEATURE_DICT, FEATURE_IDS, FEATURE_SEO, featurePath } from "@/lib/feature-pages";
import ByLocale from "@/components/i18n/ByLocale";
import { pluralUk } from "@/lib/i18n/locale";
import { ukCategory, ukStyle } from "@/lib/i18n/catalog-uk";
import { productPages, sitemapProducts } from "./products";
import LinkList from "./LinkList";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  title: "Sitemap: All Categories, Brands & Products",
  description: "Map of GOO: sections, categories, brands, outfits, articles and every product, 500 to a page.",
  path: "/sitemap-page",
});

/**
 * Text in both languages (G2-106). The page is rendered on the server, in
 * English, like every page; `ByLocale` swaps in the Ukrainian after mount.
 * Names from the catalogue — brands, categories, styles, products, articles —
 * stay as the catalogue has them.
 */
function T({ en, uk }: { en: string; uk: string }) {
  return <ByLocale en={en} uk={uk} />;
}

/** "12 items" / «12 товарів»; "14,318" / «14 318» (G2-176). */
function count(n: number, en: string, one: string, few: string, many: string) {
  return <T en={`${formatCount(n, "en")} ${en}`} uk={`${formatCount(n, "uk")} ${pluralUk(n, one, few, many)}`} />;
}

/** A bare number with its digits grouped by the visitor's language. */
function Num({ n }: { n: number }) {
  return <T en={formatCount(n, "en")} uk={formatCount(n, "uk")} />;
}

type SiteLink = { href: string; en: string; uk: string };

const SITE_SECTIONS: { key: string; en: string; uk: string; links: SiteLink[] }[] = [
  {
    key: "main",
    en: "Main",
    uk: "Головне",
    links: [
      { href: "/", en: "Home", uk: "Головна" },
      { href: "/browse", en: "Browse Outfits", uk: "Каталог образів" },
      { href: "/brands", en: "All Brands", uk: "Усі бренди" },
      ...FEATURE_IDS.map((id) => ({ href: featurePath(id), en: FEATURE_SEO[id].name, uk: FEATURE_DICT.uk.names[id] })),
      { href: "/plans", en: "Plans & Pricing", uk: "Тарифи" },
      { href: "/about", en: "About", uk: "Про нас" },
      { href: "/contacts", en: "Contacts", uk: "Контакти" },
      { href: "/blog", en: "Journal", uk: "Журнал" },
    ],
  },
  {
    key: "legal",
    en: "Legal",
    uk: "Правова інформація",
    links: [
      { href: "/privacy", en: "Privacy Policy", uk: "Політика конфіденційності" },
      { href: "/terms", en: "Terms of Service", uk: "Умови користування" },
      { href: "/cookie", en: "Cookie Policy", uk: "Політика cookie" },
      { href: "/refund", en: "Refund Policy", uk: "Політика повернення" },
    ],
  },
];

export default async function SitemapPage() {
  // Bounded, not just error-handled: this runs during `next build`, and a
  // database that goes quiet rather than failing would otherwise hang the deploy
  // until the platform's own timeout kills it. See lib/server/with-timeout.
  const [products, outfits, blogPosts, landings, counts] = await Promise.all([
    sitemapProducts(),
    withTimeout(getAllOutfits(), [], "sitemap outfits"),
    withTimeout(getAllBlogPosts({ publishedOnly: true }), [], "sitemap posts"),
    withTimeout(allLandings(), [], "sitemap landing pages"),
    // The number of pieces the homepage and /browse quote (G2-176).
    withTimeout(catalogueCounts(), { pieces: 0, brands: 0 }, "sitemap counts"),
  ]);
  // The products themselves are on pages of their own (G2-86): all of them
  // here made this page 23 MB.
  const pages = productPages(products);
  // Category and brand pages that search engines are offered — the same ones
  // sitemap.xml lists.
  const listed = landings.filter((l) => l.indexable);
  const categories = listed.filter((l) => l.kind === "category" || l.kind === "subcategory");
  const brands = listed.filter((l) => l.kind === "brand");
  // Outfit ideas by style, the ones with enough outfits to be indexed.
  const styleLinks = outfitLandingsFrom(outfits)
    .filter((l) => l.indexable)
    .map((l) => ({ href: l.path, en: `${l.label} outfits`, uk: `Образи: ${ukStyle(l.style)}` }));
  const sections = styleLinks.length
    ? [SITE_SECTIONS[0], { key: "ideas", en: "Outfit ideas", uk: "Ідеї образів", links: styleLinks }, ...SITE_SECTIONS.slice(1)]
    : SITE_SECTIONS;

  return (
    <div className="min-h-screen">

      {/* Hero */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-12 pt-6 md:pt-24 pb-8 md:pb-16">
        <p className="text-[10px] tracking-[0.22em] uppercase font-medium text-[var(--foreground-subtle)] mb-4 max-md:hidden">
          <T en="Navigation" uk="Навігація" />
        </p>
        <h1 className="text-5xl md:text-6xl font-black uppercase text-[var(--foreground)] leading-[1.05] max-md:text-[28px] max-md:font-semibold max-md:normal-case max-md:leading-[1.15]">
          <T en="Sitemap" uk="Карта сайту" />
        </h1>
        <p className="mt-4 text-sm text-[var(--foreground-muted)] max-w-sm max-md:mt-1.5 max-md:text-[15px]">
          <T en="Every page on GOO — organised by section." uk="Усі сторінки GOO за розділами." />
        </p>
      </section>

      {/* Static sections */}
      <section className="border-t border-[var(--border)]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-8 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] max-md:gap-2.5 max-md:bg-transparent">
            {sections.map((section) => (
              <div key={section.key} className="bg-[var(--background)] p-8 max-md:rounded-2xl max-md:bg-[var(--surface)] max-md:px-4 max-md:pt-3.5 max-md:pb-1">
                <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-6 max-md:font-sans max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
                  <T en={section.en} uk={section.uk} />
                </p>
                <ul className="space-y-3 max-md:space-y-0">
                  {section.links.map((link) => (
                    <li key={link.href} className="max-md:not-first:shadow-[inset_0_1px_0_var(--border)]">
                      <Link
                        href={link.href}
                        className="text-sm text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors duration-150 max-md:flex max-md:h-11 max-md:items-center max-md:text-base max-md:text-[var(--foreground)]"
                      >
                        <T en={link.en} uk={link.uk} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Outfits count tile */}
            <div className="bg-[var(--background)] p-8 flex flex-col justify-between max-md:rounded-2xl max-md:bg-[var(--surface)] max-md:p-4">
              <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-6 max-md:font-sans max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
                <T en="Outfits" uk="Образи" />
              </p>
              <p className="text-5xl font-black text-[var(--foreground)] max-md:text-[32px] max-md:font-semibold">
                <Num n={outfits.length} />
              </p>
              <Link
                href="/browse"
                className="mt-6 self-start text-[10px] tracking-[0.14em] uppercase text-[var(--foreground)] border border-[var(--border)] px-4 py-2 hover:border-[var(--foreground)] transition-colors duration-200 max-md:mt-3 max-md:inline-flex max-md:h-11 max-md:items-center max-md:px-4 max-md:py-0 max-md:rounded-full max-md:border-0 max-md:bg-[var(--fg-overlay-08)] max-md:text-[15px] max-md:normal-case max-md:tracking-normal"
              >
                <T en="Browse all →" uk="Дивитися всі →" />
              </Link>
            </div>

            {/* Products count tile */}
            <div className="bg-[var(--surface)] p-8 flex flex-col justify-between max-md:rounded-2xl max-md:p-4">
              <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-6 max-md:font-sans max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
                <T en="Products" uk="Товари" />
              </p>
              <p className="text-5xl font-black text-[var(--foreground)] max-md:text-[32px] max-md:font-semibold">
                <Num n={counts.pieces || products.length} />
              </p>
              <Link
                href="/browse"
                className="mt-6 self-start text-[10px] tracking-[0.14em] uppercase text-[var(--foreground)] border border-[var(--border)] px-4 py-2 hover:border-[var(--foreground)] transition-colors duration-200 max-md:mt-3 max-md:inline-flex max-md:h-11 max-md:items-center max-md:px-4 max-md:py-0 max-md:rounded-full max-md:border-0 max-md:bg-[var(--fg-overlay-08)] max-md:text-[15px] max-md:normal-case max-md:tracking-normal"
              >
                <T en="Explore →" uk="Перейти →" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Outfits list */}
      {outfits.length > 0 && (
        <section className="border-t border-[var(--border)] bg-[var(--surface)]">
          <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-8 md:py-20">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_3fr] gap-4 md:gap-20 items-start">
              <div>
                <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-2 max-md:font-sans max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
                  <T en="Outfits" uk="Образи" />
                </p>
                <p className="text-3xl font-bold text-[var(--foreground)] max-md:text-2xl max-md:font-semibold">
                  {count(outfits.length, "looks", "образ", "образи", "образів")}
                </p>
              </div>
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-px">
                {outfits.map((outfit) => (
                  <div
                    key={outfit.id}
                    className="break-inside-avoid border-b border-[var(--border)] py-4 first:pt-0"
                  >
                    <Link
                      href={`/outfit/${outfit.id}`}
                      className="group flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-[var(--foreground)] group-hover:opacity-60 transition-opacity duration-150 truncate max-md:text-base">
                          <span translate="no"><MoneyText text={outfitDisplayName(outfit)} /></span>
                        </p>
                        {outfit.styleKeywords.length > 0 && (
                          <p className="text-[10px] text-[var(--foreground-subtle)] mt-0.5 capitalize max-md:text-[13px] max-md:text-[var(--foreground-muted)]">
                            <T en={outfit.styleKeywords.join(", ")} uk={outfit.styleKeywords.map(ukStyle).join(", ")} />
                          </p>
                        )}
                      </div>
                      <span className="text-[var(--foreground-subtle)] group-hover:text-[var(--foreground)] transition-colors shrink-0 mt-0.5">
                        →
                      </span>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Categories */}
      {categories.length > 0 && (
        <ListSection
          label={<T en="Categories" uk="Категорії" />}
          title={count(categories.filter((c) => c.kind === "category").length, "categories", "категорія", "категорії", "категорій")}
        >
          <LinkList
            rows={categories.map((c) => ({
              href: c.path,
              // Names in Ukrainian from the same list as the footer and the catalogue (G2-177).
              title:
                c.kind === "category" ? (
                  <T en={c.name} uk={ukCategory(c.name)} />
                ) : (
                  <T
                    en={`${c.parent?.name ?? ""} · ${c.name}`}
                    uk={`${ukCategory(c.parent?.name ?? "")} · ${ukCategory(c.name)}`}
                  />
                ),
              note: itemsNote(c.count),
            }))}
          />
        </ListSection>
      )}

      {/* Brands */}
      {brands.length > 0 && (
        <ListSection label={<T en="Brands" uk="Бренди" />} title={count(brands.length, "brands", "бренд", "бренди", "брендів")} surface>
          <LinkList rows={brands.map((b) => ({ href: b.path, title: b.name, name: true, note: itemsNote(b.count) }))} />
          <Link
            href="/brands"
            className="mt-8 inline-block text-[10px] tracking-[0.14em] uppercase text-[var(--foreground)] border border-[var(--border)] px-4 py-2 hover:border-[var(--foreground)] transition-colors duration-200 max-md:mt-5 max-md:inline-flex max-md:h-11 max-md:items-center max-md:px-4 max-md:py-0 max-md:rounded-full max-md:border-0 max-md:bg-[var(--fg-overlay-08)] max-md:text-[15px] max-md:normal-case max-md:tracking-normal"
          >
            <T en="All brands →" uk="Усі бренди →" />
          </Link>
        </ListSection>
      )}

      {/* Products, a page per PRODUCTS_PER_PAGE */}
      {pages.length > 0 && (
        <ListSection label={<T en="Products" uk="Товари" />} title={count(counts.pieces || products.length, "items", "товар", "товари", "товарів")}>
          <LinkList
            rows={pages.map((p) => ({
              href: p.path,
              title: p.label,
              name: true,
              note: (
                <T
                  en={`Products ${formatCount(p.from, "en")}–${formatCount(p.to, "en")}`}
                  uk={`Товари ${formatCount(p.from, "uk")}–${formatCount(p.to, "uk")}`}
                />
              ),
            }))}
          />
        </ListSection>
      )}

      {/* Blog list */}
      {blogPosts.length > 0 && (
        <section className="border-t border-[var(--border)] bg-[var(--surface)]">
          <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-8 md:py-20">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_3fr] gap-4 md:gap-20 items-start">
              <div>
                <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-2 max-md:font-sans max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
                  <T en="Journal" uk="Журнал" />
                </p>
                <p className="text-3xl font-bold text-[var(--foreground)] max-md:text-2xl max-md:font-semibold">
                  {count(blogPosts.length, "articles", "стаття", "статті", "статей")}
                </p>
              </div>
              <div className="space-y-0">
                {blogPosts.map((post) => (
                  <div
                    key={post.slug}
                    className="border-b border-[var(--border)] py-5 first:pt-0"
                  >
                    <Link
                      href={`/blog/${post.slug}`}
                      className="group flex items-start justify-between gap-6"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-[var(--foreground)] group-hover:opacity-60 transition-opacity duration-150 max-md:text-base" translate="no">
                          {post.title}
                        </p>
                        {post.publishedAt && (
                          <p className="text-[10px] text-[var(--foreground-subtle)] mt-1 max-md:text-[13px] max-md:text-[var(--foreground-muted)]">
                            <T en={formatDate(post.publishedAt, "en-US")} uk={formatDate(post.publishedAt, "uk-UA")} />
                          </p>
                        )}
                      </div>
                      <span className="text-[var(--foreground-subtle)] group-hover:text-[var(--foreground)] transition-colors shrink-0 mt-0.5">
                        →
                      </span>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Footer note */}
      <section className="border-t border-[var(--border)]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-6 md:py-10 flex items-center justify-between gap-4 flex-wrap">
          <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]">
            <span translate="no">goo-fashion.com</span> · <T en="Updated hourly" uk="Оновлюється щогодини" />
          </p>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] hover:text-[var(--foreground)] transition-colors max-md:py-3 max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]"
          >
            <T en="XML Sitemap ↗" uk="XML-карта сайту ↗" />
          </a>
        </div>
      </section>

    </div>
  );
}

function itemsNote(n: number) {
  return count(n, "items", "товар", "товари", "товарів");
}

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
}

/** A titled list of links, as every list on this page is laid out. */
function ListSection({
  label,
  title,
  surface,
  children,
}: {
  label: React.ReactNode;
  title: React.ReactNode;
  surface?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`border-t border-[var(--border)]${surface ? " bg-[var(--surface)]" : ""}`}>
      <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-8 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_3fr] gap-4 md:gap-20 items-start">
          <div>
            <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-2 max-md:font-sans max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)] max-md:mb-1">
              {label}
            </p>
            <p className="text-3xl font-bold text-[var(--foreground)] max-md:text-2xl max-md:font-semibold">
              {title}
            </p>
          </div>
          <div>{children}</div>
        </div>
      </div>
    </section>
  );
}

