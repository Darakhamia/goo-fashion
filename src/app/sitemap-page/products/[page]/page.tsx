import type { Metadata } from "next";
import ByLocale from "@/components/i18n/ByLocale";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { displayProductName } from "@/lib/product-name";
import LinkList from "../../LinkList";
import { productPages, productsOnPage, sitemapProducts, type ProductPage } from "../../products";

// The HTML sitemap's products, 500 to a page (G2-86). Built on first visit,
// then refreshed hourly like /sitemap-page itself.
export const revalidate = 3600;
export async function generateStaticParams(): Promise<{ page: string }[]> {
  return [];
}

interface Props {
  params: Promise<{ page: string }>;
}

/** The page the address names, with the list it belongs to; undefined for no such page. */
async function load(param: string): Promise<{ page: ProductPage; pages: ProductPage[] } | undefined> {
  if (!/^[1-9]\d{0,4}$/.test(param)) return undefined;
  const pages = productPages(await sitemapProducts());
  const page = pages[Number(param) - 1];
  return page ? { page, pages } : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).page);
  if (!found) return {};
  const { page } = found;
  return pageMetadata({
    title: `Sitemap: products ${page.from}–${page.to}`,
    description: `Products ${page.from}–${page.to} on GOO by brand: ${page.label}.`,
    path: page.path,
  });
}

export default async function SitemapProductsPage({ params }: Props) {
  const found = await load((await params).page);
  if (!found) notFound();
  const { page, pages } = found;
  const products = productsOnPage(await sitemapProducts(), page.number);
  const prev = pages[page.number - 2];
  const next = pages[page.number];

  return (
    <div className="min-h-screen">
      <section className="max-w-[1440px] mx-auto px-5 md:px-12 pt-6 md:pt-24 pb-8 md:pb-16">
        <p className="text-[10px] tracking-[0.22em] uppercase font-medium text-[var(--foreground-subtle)] mb-4 max-md:hidden">
          <Link href="/sitemap-page" className="hover:text-[var(--foreground)] transition-colors">
            <ByLocale en="Sitemap" uk="Карта сайту" />
          </Link>{" "}
          / <ByLocale en="Products" uk="Товари" />
        </p>
        <h1 className="text-5xl md:text-6xl font-black uppercase text-[var(--foreground)] leading-[1.05] max-md:text-[28px] max-md:font-semibold max-md:normal-case max-md:leading-[1.15]">
          <ByLocale en="Products" uk="Товари" /> {page.from}–{page.to}
        </h1>
        <p className="mt-4 text-sm text-[var(--foreground-muted)] max-w-sm max-md:mt-1.5 max-md:text-[15px]">
          {page.label} ·{" "}
          <ByLocale
            en={`page ${page.number} of ${pages.length}`}
            uk={`сторінка ${page.number} з ${pages.length}`}
          />
        </p>
      </section>

      <section className="border-t border-[var(--border)]">
        <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-8 md:py-20">
          <LinkList rows={products.map((p) => ({ href: `/product/${p.id}`, title: displayProductName(p), note: p.brand }))} />
        </div>
      </section>

      <nav
        aria-label="Product pages"
        className="border-t border-[var(--border)]"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-12 py-6 md:py-10 flex items-center justify-between gap-4 flex-wrap">
          {prev ? <PagerLink page={prev} rel="prev">← {prev.from}–{prev.to}</PagerLink> : <span />}
          <Link
            href="/sitemap-page"
            className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] hover:text-[var(--foreground)] transition-colors max-md:py-3 max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]"
          >
            <ByLocale en="All pages" uk="Усі сторінки" />
          </Link>
          {next ? <PagerLink page={next} rel="next">{next.from}–{next.to} →</PagerLink> : <span />}
        </div>
      </nav>
    </div>
  );
}

function PagerLink({ page, rel, children }: { page: ProductPage; rel: string; children: React.ReactNode }) {
  return (
    <Link
      href={page.path}
      rel={rel}
      prefetch={false}
      className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground)] border border-[var(--border)] px-4 py-2 hover:border-[var(--foreground)] transition-colors duration-200 max-md:inline-flex max-md:h-11 max-md:items-center max-md:px-4 max-md:py-0 max-md:rounded-full max-md:border-0 max-md:bg-[var(--fg-overlay-08)] max-md:text-[15px] max-md:normal-case max-md:tracking-normal"
    >
      {children}
    </Link>
  );
}
