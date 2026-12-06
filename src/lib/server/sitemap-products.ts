/**
 * What the two sitemaps need of every product (G2-57).
 *
 * `sitemap.xml` lists every piece with its date and photos, `/sitemap-page`
 * with its name and brand. Both read the whole catalogue for that — 18
 * requests and 32 MB from the database. goo_sitemap_products (migration 041)
 * answers with just these fields in one request; without it the catalogue is
 * read as before.
 */
import { getAllProducts, shuffleArray } from "@/lib/data/db";
import { callDbFunction } from "@/lib/server/db-function";

/** How many photos of a product the sitemap lists. */
export const IMAGES_PER_PRODUCT = 5;

export interface SitemapProduct {
  id: string;
  name: string;
  brand: string;
  /** When it last changed (created, if never since). */
  changed?: string;
  /** Its gallery, else its main photo: http(s) links only, at most IMAGES_PER_PRODUCT. */
  photos: string[];
}

/**
 * Every listed piece (one per colour group), newest first. `shuffled` puts them
 * in the order the storefront catalogue has — what /sitemap-page has always
 * listed them in.
 */
export async function readSitemapProducts(opts: { shuffled?: boolean } = {}): Promise<SitemapProduct[]> {
  const rows = await callDbFunction<[string, string, string, string | null, string[]][]>("goo_sitemap_products");
  if (rows) {
    const list = rows.map(([id, name, brand, changed, photos]) => ({ id, name, brand, changed: changed ?? undefined, photos }));
    return opts.shuffled ? shuffleArray(list) : list;
  }
  return (await getAllProducts()).map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    changed: p.updatedAt ?? p.createdAt,
    photos: (p.images?.length ? p.images : p.imageUrl ? [p.imageUrl] : [])
      .filter((src) => /^https?:\/\//.test(src))
      .slice(0, IMAGES_PER_PRODUCT),
  }));
}
