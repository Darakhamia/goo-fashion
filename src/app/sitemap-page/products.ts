/**
 * The products of the HTML sitemap, cut into pages (G2-86).
 *
 * `/sitemap-page` used to list every product on itself — 14 300 links, 23 MB
 * of HTML. Now it links to `/sitemap-page/products/<n>`, each a page of
 * `PRODUCTS_PER_PAGE` products.
 *
 * The order is by brand, then name: a product stays on its page from one hour
 * to the next, and a page's label ("Acne Studios – Arket") says what is on it.
 * The order used to be the storefront's shuffle, which would move every product
 * to another page each time the list is rebuilt.
 */
import { cache } from "react";
import { readSitemapProducts, type SitemapProduct } from "@/lib/server/sitemap-products";
import { withTimeout } from "@/lib/server/with-timeout";
import { hiddenListedPieces } from "@/lib/server/hidden-pieces";

/** Products on one page. 500 keep a page well under 1 MB. */
export const PRODUCTS_PER_PAGE = 500;

export interface ProductPage {
  /** 1-based, as in the address. */
  number: number;
  path: string;
  /** First and last brand on the page. */
  label: string;
  /** 1-based positions of its first and last product in the whole list. */
  from: number;
  to: number;
}

export function productPagePath(n: number): string {
  return `/sitemap-page/products/${n}`;
}

// A product with no brand goes last, so a page's label never starts with a blank.
const byBrandThenName = (a: SitemapProduct, b: SitemapProduct) =>
  Number(!a.brand.trim()) - Number(!b.brand.trim()) ||
  a.brand.localeCompare(b.brand, "en", { sensitivity: "base" }) ||
  a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
  a.id.localeCompare(b.id);

/**
 * Every listed product in sitemap order, less those the storefront hides
 * (no photo): the page counts as the homepage and /browse do (G2-176), and its
 * last page ends at that count. Bounded: the page is prerendered during `next build`.
 */
export const sitemapProducts = cache(async (): Promise<SitemapProduct[]> => {
  const [list, hidden] = await Promise.all([
    withTimeout(readSitemapProducts(), [], "sitemap products"),
    withTimeout(hiddenListedPieces(), [], "sitemap hidden pieces"),
  ]);
  const gone = new Set(hidden.map((h) => h.id));
  return list.filter((p) => !gone.has(p.id)).sort(byBrandThenName);
});

/** "Acne Studios – Arket": the first and last brand among some products. */
function brandRange(products: SitemapProduct[]): string {
  const brands = products.map((p) => p.brand.trim()).filter(Boolean);
  if (!brands.length) return "Other";
  const first = brands[0];
  const last = brands[brands.length - 1];
  return first === last ? first : `${first} – ${last}`;
}

/** The pages a list of products makes. Pure. */
export function productPages(products: SitemapProduct[]): ProductPage[] {
  const pages: ProductPage[] = [];
  for (let start = 0; start < products.length; start += PRODUCTS_PER_PAGE) {
    const end = Math.min(start + PRODUCTS_PER_PAGE, products.length);
    const number = pages.length + 1;
    pages.push({
      number,
      path: productPagePath(number),
      label: brandRange(products.slice(start, end)),
      from: start + 1,
      to: end,
    });
  }
  return pages;
}

/** Products on page `n` (1-based); empty past the end. */
export function productsOnPage(products: SitemapProduct[], n: number): SitemapProduct[] {
  return products.slice((n - 1) * PRODUCTS_PER_PAGE, n * PRODUCTS_PER_PAGE);
}
