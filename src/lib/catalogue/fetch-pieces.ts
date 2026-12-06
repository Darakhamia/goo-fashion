/**
 * Pieces by id, and the first few cards of a query, as catalogue cards
 * (/api/products/list). For pages that used to look them up in the whole
 * catalogue they downloaded: the stylist drawer and the builder (G2-56).
 */
import type { Product } from "@/lib/types";
import { MAX_PAGE, queryParams, type CataloguePage, type CatalogueQuery } from "./query";

async function page(query: CatalogueQuery, limit: number): Promise<CataloguePage> {
  const params = queryParams(query);
  params.set("limit", String(limit));
  const res = await fetch(`/api/products/list?${params}`);
  if (!res.ok) throw new Error(`products ${res.status}`);
  const json = (await res.json()) as CataloguePage;
  if (!Array.isArray(json?.items)) throw new Error("products: not a page");
  return json;
}

/** Ids per request: each is a URL parameter of ~40 characters. */
const IDS_PER_REQUEST = 50;

/**
 * The card holding each id — the piece's own, or the card of the model it is a
 * colour of. An id no card holds (a piece since delisted) is left out.
 */
export async function cardsByIds(ids: string[]): Promise<Map<string, Product>> {
  const wanted = [...new Set(ids.filter(Boolean))];
  const found = new Map<string, Product>();
  for (let i = 0; i < wanted.length; i += IDS_PER_REQUEST) {
    const batch = wanted.slice(i, i + IDS_PER_REQUEST);
    const { items } = await page({ surface: "browse", ids: batch }, MAX_PAGE);
    for (const { product } of items) {
      for (const id of batch) {
        if (product.id === id || product.variants?.some((v) => v.id === id)) {
          if (!found.has(id) || product.id === id) found.set(id, product);
        }
      }
    }
  }
  return found;
}

/** The first `limit` cards of a query, in its order. */
export async function firstCards(query: CatalogueQuery, limit: number): Promise<Product[]> {
  return (await page(query, limit)).items.map((i) => i.product);
}
