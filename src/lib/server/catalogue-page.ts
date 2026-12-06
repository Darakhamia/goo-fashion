/**
 * Answers a catalogue query (lib/catalogue/query) from the server's one cached
 * catalogue: a page of cards and the count, as lists carry pieces
 * (lib/data/list-product). /api/products/list and the /browse page call it.
 *
 * Filtering 17,000 pieces in memory takes a few milliseconds; reading them
 * from the database takes 18 requests, so the catalogue read stays the one
 * cached for a minute (lib/data/db). What is worked out from it — the search
 * index, the category tree, recent answers — is kept against that very list
 * and goes with it when it is dropped or expires: a save in the studio, or a
 * change of categories (refreshCatalogue), shows on the next request.
 */
import type { Product } from "@/lib/types";
import type { CategoryGroup } from "@/lib/categories";
import { readStorefrontCatalogue } from "@/lib/data/db";
import { toListProduct } from "@/lib/data/list-product";
import { loadCategoryTree } from "@/lib/server/category-tree";
import {
  MAX_PAGE,
  brandsFor,
  queryParams,
  runQuery,
  searchIndex,
  type CatalogueItem,
  type CataloguePage,
  type CatalogueQuery,
  type SearchIndex,
} from "@/lib/catalogue/query";

/** Answers kept per catalogue read: paging through one query, or Back to it, is a slice. */
const KEEP_ANSWERS = 200;

interface Derived {
  index: SearchIndex;
  tree: Promise<CategoryGroup[]>;
  answers: Map<string, CatalogueItem[]>;
  brands: Map<string, string[]>;
}

const derived = new WeakMap<readonly Product[], Derived>();

function derivedFor(products: readonly Product[]): Derived {
  let d = derived.get(products);
  if (!d) {
    d = {
      index: searchIndex(products),
      tree: loadCategoryTree().then((t) => t.groups),
      answers: new Map(),
      brands: new Map(),
    };
    derived.set(products, d);
  }
  return d;
}

/** The newest `KEEP_ANSWERS` entries stay; a hit moves to the end. */
function remember<T>(map: Map<string, T>, key: string, value: T): T {
  map.delete(key);
  map.set(key, value);
  if (map.size > KEEP_ANSWERS) map.delete(map.keys().next().value as string);
  return value;
}

export interface PageRequest {
  offset?: number;
  limit?: number;
  /** Also return the brands for the brand filter. */
  facets?: boolean;
}

export async function cataloguePage(
  query: CatalogueQuery,
  { offset = 0, limit = 20, facets = false }: PageRequest = {},
): Promise<{ page: CataloguePage | null; error: string | null }> {
  const { products, error } = await readStorefrontCatalogue();
  if (error) return { page: null, error };

  const d = derivedFor(products);
  const tree = await d.tree;
  const key = queryParams({ ...query, liked: undefined, ids: undefined }).toString();
  // Likes and lookups are one visitor's: worked out each time, not kept.
  const personal = Boolean(query.liked || query.ids);
  const cached = personal ? undefined : d.answers.get(key);
  const all = cached ?? runQuery(products, d.index, query, tree);
  if (!personal) remember(d.answers, key, all);

  const from = Math.max(0, Math.floor(offset));
  const size = Math.min(MAX_PAGE, Math.max(0, Math.floor(limit)));
  const page: CataloguePage = {
    total: all.length,
    items: all.slice(from, from + size).map(({ product, variantId }) => ({
      product: toListProduct(product),
      variantId,
    })),
  };

  if (facets) {
    const brandKey = query.surface === "builder" ? `builder|${(query.subcategories ?? []).join(",")}|${(query.categories ?? []).join(",")}` : "browse";
    page.brands = d.brands.get(brandKey) ?? remember(d.brands, brandKey, brandsFor(products, query, tree));
  }
  return { page, error: null };
}
