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
 *
 * Each answer names the catalogue's `version`. A list fetched page by page
 * fits together only within one version: the browser refetches the pages it
 * holds of an older one (lib/catalogue/use-catalogue-pages).
 */
import type { Product } from "@/lib/types";
import type { CategoryGroup } from "@/lib/categories";
import { readStorefrontCatalogue } from "@/lib/data/db";
import { toListProduct } from "@/lib/data/list-product";
import { loadCategoryTree } from "@/lib/server/category-tree";
import { storefrontRates } from "@/lib/server/fx";
import { ratesToUsd } from "@/lib/currency";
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

/**
 * Cards kept, all answers together. An answer is kept as positions, two
 * numbers a card (8 bytes): this is about 8 MB, whatever the queries — a
 * builder visit's random order and every search typed make new ones.
 */
const KEEP_CARDS = 1_000_000;
/** Brand lists kept per catalogue read (one per builder category). */
const KEEP_BRAND_LISTS = 100;

/** An answer as positions: the card's piece, and its colour (-1 for none). */
interface Answer {
  product: Int32Array;
  variant: Int32Array;
}

interface Derived {
  index: SearchIndex;
  /** Each piece's position in the list, for packing answers. */
  position: Map<Product, number>;
  tree: Promise<CategoryGroup[]>;
  answers: Map<string, Answer>;
  cards: number;
  brands: Map<string, string[]>;
}

const derived = new WeakMap<readonly Product[], Derived>();

function derivedFor(products: readonly Product[]): Derived {
  let d = derived.get(products);
  if (!d) {
    d = {
      index: searchIndex(products),
      position: new Map(products.map((p, i) => [p, i])),
      tree: loadCategoryTree().then((t) => t.groups),
      answers: new Map(),
      cards: 0,
      brands: new Map(),
    };
    derived.set(products, d);
  }
  return d;
}

function pack(at: Map<Product, number>, items: CatalogueItem[]): Answer {
  const answer = { product: new Int32Array(items.length), variant: new Int32Array(items.length) };
  items.forEach(({ product, variantId }, i) => {
    answer.product[i] = at.get(product)!;
    answer.variant[i] = variantId ? (product.variants ?? []).findIndex((v) => v.id === variantId) : -1;
  });
  return answer;
}

function unpack(products: readonly Product[], answer: Answer, from: number, to: number): CatalogueItem[] {
  const items: CatalogueItem[] = [];
  for (let i = from; i < Math.min(to, answer.product.length); i++) {
    const product = products[answer.product[i]];
    const v = answer.variant[i];
    items.push({ product, variantId: v >= 0 ? product.variants![v].id : null });
  }
  return items;
}

/** Keeps an answer, dropping the oldest while the cards kept are over budget. */
function remember(d: Derived, key: string, answer: Answer) {
  const old = d.answers.get(key);
  if (old) {
    d.answers.delete(key);
    d.cards -= old.product.length;
  }
  if (answer.product.length > KEEP_CARDS) return;
  d.answers.set(key, answer);
  d.cards += answer.product.length;
  while (d.cards > KEEP_CARDS) {
    const [oldest, kept] = d.answers.entries().next().value as [string, Answer];
    d.answers.delete(oldest);
    d.cards -= kept.product.length;
  }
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
  const { products, error, version } = await readStorefrontCatalogue();
  if (error) return { page: null, error };

  const d = derivedFor(products);
  const tree = await d.tree;
  // Price sorts and "Under $X" go by the dollars the cards print, converted
  // with the same table the browser gets (G2-124).
  const toUsd = ratesToUsd((await storefrontRates()).rates);
  const from = Math.max(0, Math.floor(offset) || 0);
  const size = Math.min(MAX_PAGE, Math.max(0, Math.floor(limit) || 0));

  let total: number;
  let items: CatalogueItem[];
  // Likes and lookups are one visitor's: worked out each time, not kept.
  if (query.liked || query.ids) {
    const all = runQuery(products, d.index, query, tree, toUsd);
    total = all.length;
    items = all.slice(from, from + size);
  } else {
    const key = queryParams(query).toString();
    let answer = d.answers.get(key);
    if (!answer) answer = pack(d.position, runQuery(products, d.index, query, tree, toUsd));
    remember(d, key, answer);
    total = answer.product.length;
    items = unpack(products, answer, from, from + size);
  }

  const page: CataloguePage = {
    version,
    total,
    items: items.map(({ product, variantId }) => ({ product: toListProduct(product), variantId })),
  };

  if (facets) {
    const brandKey = query.surface === "builder" ? `builder|${(query.subcategories ?? []).join(",")}|${(query.categories ?? []).join(",")}` : "browse";
    let brands = d.brands.get(brandKey);
    if (!brands) {
      brands = brandsFor(products, query, tree);
      d.brands.set(brandKey, brands);
      if (d.brands.size > KEEP_BRAND_LISTS) d.brands.delete(d.brands.keys().next().value as string);
    }
    page.brands = brands;
  }
  return { page, error: null };
}
