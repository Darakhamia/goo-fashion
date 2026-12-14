/**
 * A page of the storefront catalogue: what /browse, the builder and the stylist
 * ask the server for (G2-56).
 *
 * They used to download the whole catalogue — 17,000 pieces, 20 MB — and
 * filter, sort and page it in the browser. Now they send the filters and get
 * back one page and the count. The rules are the ones each page had: Browse
 * and the builder differ in search, sort and the colour fallback, so a query
 * names its `surface` and keeps its own.
 *
 * This file is shared by the browser (building the request) and the server
 * (lib/server/catalogue-page, answering it), so it imports nothing server-only.
 */
import type { Gender, Product, ProductSwatch } from "@/lib/types";
import { resolveSubcategory, subcategoryToValue, type CategoryGroup } from "@/lib/categories";
import { matchesStyles } from "@/lib/style-keywords";
import type { StyleKeyword } from "@/lib/types";
import { fallbackToUsd } from "@/lib/currency";
import { hasPrice, piecePrice, type ToUsd } from "@/lib/price";
import { STANDARD_COLORS } from "./standard-colors";
import { LONGEST_SEARCH, normalise, phraseOf, searchText, wordsMatcher } from "./search";

export type CatalogueSurface = "browse" | "builder";

export type BrowseSort = "featured" | "price-asc" | "price-desc" | "newest";
export type BuilderSort = "featured" | "price-asc" | "price-desc" | "new-in";

export interface CatalogueQuery {
  surface: CatalogueSurface;
  /**
   * Browse: every word somewhere in brand, name, category, subcategory or
   * colours (lib/catalogue/search); builder: the phrase in name or brand.
   */
  search?: string;
  brands?: string[];
  /** Subcategory labels. A piece with no subcategory answers to its whole category. */
  subcategories?: string[];
  /** Category values, used only when no subcategory is picked (a builder slot). */
  categories?: string[];
  gender?: Gender | null;
  maxPrice?: number | null;
  /** Colour group ids. */
  colors?: number[];
  /**
   * Builder only: the colour names picked, for a piece filed under no colour
   * group (matched on its own colour names, STANDARD_COLORS).
   */
  colorNames?: string[];
  styles?: string[];
  /** Only these pieces — the visitor's likes. Matched on the card's own id. */
  liked?: string[];
  /** Only the cards holding these pieces, as the card or as one of its colours. */
  ids?: string[];
  sort?: string;
  /** Builder's "featured" order: a random number the page picks once. */
  seed?: number;
}

/** A card: the piece, and the colour it opens on when a colour filter picked one. */
export interface CatalogueItem {
  product: Product;
  variantId: string | null;
}

export interface CataloguePage {
  /**
   * The catalogue the answer comes from (lib/data/db): it grows whenever the
   * catalogue changes. Pages of one list fit together only within a version.
   */
  version: number;
  /** Cards matching the query, all pages together. */
  total: number;
  items: CatalogueItem[];
  /** Brands to offer in the brand filter, when asked for (`facets`). */
  brands?: string[];
}

/** Most cards one request returns. */
export const MAX_PAGE = 200;

// ── The query as a URL ────────────────────────────────────────────────────────

const LISTS = {
  brands: "brand",
  subcategories: "subcat",
  categories: "cat",
  colorNames: "colorName",
  styles: "style",
  liked: "liked",
  ids: "id",
} as const;

/**
 * Most values a request may repeat a list parameter with (the longest search
 * is `LONGEST_SEARCH`, lib/catalogue/search). More than any page sends; a
 * request past them is cut down to them, so nobody makes the server filter by ten thousand brands.
 */
const MOST: Record<keyof typeof LISTS | "colors", number> = {
  brands: 50,
  subcategories: 100,
  categories: 50,
  colorNames: 30,
  styles: 20,
  liked: 0,
  ids: 200,
  colors: 30,
};

/**
 * The query as URL parameters, in a fixed order, so one query is always one
 * address — what the CDN and the page cache (lib/catalogue/use-catalogue-pages)
 * key on.
 */
export function queryParams(query: CatalogueQuery): URLSearchParams {
  const params = new URLSearchParams();
  params.set("surface", query.surface);
  const search = query.search?.trim();
  if (search) params.set("q", search);
  for (const [field, name] of Object.entries(LISTS) as [keyof typeof LISTS, string][]) {
    for (const value of query[field] ?? []) params.append(name, value);
  }
  for (const id of query.colors ?? []) params.append("color", String(id));
  if (query.gender) params.set("gender", query.gender);
  if (query.maxPrice !== null && query.maxPrice !== undefined) params.set("max", String(query.maxPrice));
  if (query.sort) params.set("sort", query.sort);
  if (query.seed !== undefined) params.set("seed", String(query.seed));
  return params;
}

const GENDERS = new Set(["women", "men", "unisex"]);

/** The query a request carries — the inverse of `queryParams`. */
export function queryFromParams(params: URLSearchParams): CatalogueQuery {
  const query: CatalogueQuery = { surface: params.get("surface") === "builder" ? "builder" : "browse" };
  const search = params.get("q");
  if (search) query.search = search.slice(0, LONGEST_SEARCH);
  for (const [field, name] of Object.entries(LISTS) as [keyof typeof LISTS, string][]) {
    // Likes come only in a POST body (/api/products/list), never in an address.
    const values = params.getAll(name).filter(Boolean).slice(0, MOST[field]);
    if (values.length) query[field] = values;
  }
  const colors = params.getAll("color").slice(0, MOST.colors).map(Number).filter(Number.isFinite);
  if (colors.length) query.colors = colors;
  const gender = params.get("gender");
  if (gender && GENDERS.has(gender)) query.gender = gender as Gender;
  const max = Number(params.get("max"));
  if (params.has("max") && Number.isFinite(max)) query.maxPrice = max;
  const sort = params.get("sort");
  if (sort) query.sort = sort;
  const seed = Number(params.get("seed"));
  if (params.has("seed") && Number.isFinite(seed)) query.seed = seed;
  return query;
}

// ── Running a query ───────────────────────────────────────────────────────────

/** Lower-cased search fields of a catalogue, worked out once per catalogue read. */
export interface SearchIndex {
  /** Builder: lower-cased name and brand. */
  name: string[];
  brand: string[];
  /** Browse: all a piece answers to, and its brand, normalised (lib/catalogue/search). */
  text: string[];
  brandWords: string[];
}

export function searchIndex(products: readonly Product[]): SearchIndex {
  // Browse's text takes ~90 ms for 17,000 pieces (the card name is built for
  // each): worked out on the first search, not on every catalogue read.
  let text: string[] | null = null;
  let brandWords: string[] | null = null;
  return {
    name: products.map((p) => p.name.toLowerCase()),
    brand: products.map((p) => p.brand.toLowerCase()),
    get text() {
      return (text ??= products.map(searchText));
    },
    get brandWords() {
      return (brandWords ??= products.map((p) => normalise(p.brand)));
    },
  };
}

/**
 * The pieces in the query's category: its subcategories, or else its
 * categories. Positions in `products`, so the search index lines up.
 */
function inCategory(products: readonly Product[], query: CatalogueQuery, tree: CategoryGroup[]): number[] {
  const all = products.map((_, i) => i);
  const subs = query.subcategories ?? [];
  if (subs.length) {
    const toValue = subcategoryToValue(tree);
    const values = new Set(subs.map((label) => toValue[label]).filter(Boolean));
    return all.filter((i) => {
      const p = products[i];
      if (!values.has(p.category)) return false;
      // A piece that records no subcategory still answers to its whole
      // category, so nothing vanishes while the field is being filled in.
      const sub = resolveSubcategory(p.category, p.subcategory, tree);
      return !sub || subs.includes(sub);
    });
  }
  const cats = query.categories ?? [];
  if (cats.length) return all.filter((i) => cats.includes(products[i].category));
  return all;
}

function matchesColor(p: Product, query: CatalogueQuery): boolean {
  const ids = query.colors ?? [];
  const names = query.colorNames ?? [];
  if (!ids.length && !names.length) return true;
  if (query.surface === "builder") {
    // Prefer colour groups; a piece filed under none is matched on its own
    // colour names (the builder's rule).
    if (p.colorGroupIds?.length) return p.colorGroupIds.some((id) => ids.includes(id));
    const own = p.colors ?? [];
    return names.some((name) => {
      const group = STANDARD_COLORS.find((c) => c.name === name);
      return group ? own.some((c) => group.matches.includes(c)) : false;
    });
  }
  return (p.colorGroupIds ?? []).some((id) => ids.includes(id));
}

/** The builder's "featured" place of a piece for a seed (the order it always had). */
function seededRank(id: string, seed: number): number {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  const h = Math.sin(seed + sum) * 10000;
  return h - Math.floor(h);
}

/**
 * What a card prints, in dollars, or null for a card that prints no price
 * (G2-124). The card shows `piecePrice` (lib/price): its cheapest store's own
 * price, or a picked colour's catalogue price. `applyFormat` prints a currency
 * the rate table lacks as dollars, so such an amount is taken as it is here too.
 */
function cardUsd(product: Product, variantId: string | null, toUsd: ToUsd): number | null {
  const variant = variantId ? (product.variants ?? []).find((v) => v.id === variantId) : null;
  const offer = piecePrice(product, variant, toUsd);
  if (!hasPrice(offer)) return null;
  return toUsd(offer.amount, offer.currency) ?? offer.amount;
}

/** Milliseconds since 1970 of when a piece was added, or null when unknown. */
function addedAt(p: Product): number | null {
  const t = p.createdAt ? Date.parse(p.createdAt) : NaN;
  return Number.isFinite(t) ? t : null;
}

/**
 * Cards in order of a number each, `dir` 1 rising and -1 falling; cards with
 * no number last. Stable: equal numbers keep the order they came in.
 */
function byKey(items: CatalogueItem[], key: (item: CatalogueItem) => number | null, dir: 1 | -1): CatalogueItem[] {
  const keyed = items.map((item) => ({ item, k: key(item) }));
  keyed.sort((a, b) => {
    if (a.k === null || b.k === null) return a.k === null ? (b.k === null ? 0 : 1) : -1;
    return (a.k - b.k) * dir;
  });
  return keyed.map((x) => x.item);
}

/**
 * The cards in the query's order (G2-124). Price sorts go by the price the
 * card prints, cards with none last; "New in" (Browse's `newest`, the
 * builder's `new-in`) by when the piece was added, newest first.
 */
function sorted(items: CatalogueItem[], query: CatalogueQuery, toUsd: ToUsd): CatalogueItem[] {
  const sort = query.sort ?? "featured";
  const price = (item: CatalogueItem) => cardUsd(item.product, item.variantId, toUsd);
  if (sort === "price-asc") return byKey(items, price, 1);
  if (sort === "price-desc") return byKey(items, price, -1);
  if (sort === (query.surface === "builder" ? "new-in" : "newest")) return byKey(items, (item) => addedAt(item.product), -1);
  if (query.surface === "builder") {
    const seed = query.seed ?? 0;
    const rank = new Map(items.map(({ product }) => [product.id, seededRank(product.id, seed)]));
    return [...items].sort((a, b) => (rank.get(a.product.id) ?? 0) - (rank.get(b.product.id) ?? 0));
  }
  // Featured: the catalogue's own (shuffled) order.
  return items;
}

/**
 * One card per piece; with a colour picked, one card per matching colour of a
 * piece, opening on that colour — so a jacket in black and in navy shows twice
 * when both are picked.
 */
function cards(list: Product[], colorIds: number[]): CatalogueItem[] {
  if (!colorIds.length) return list.map((product) => ({ product, variantId: null }));
  const items: CatalogueItem[] = [];
  const seen = new Set<string>();
  for (const product of list) {
    const variants: ProductSwatch[] = product.variants ?? [];
    const matching = variants.filter((v) => (v.colorGroupIds ?? []).some((id) => colorIds.includes(id)));
    if (!matching.length) {
      // Standalone, or no colour of it tagged: the base card once.
      if (!seen.has(product.id)) {
        seen.add(product.id);
        items.push({ product, variantId: null });
      }
      continue;
    }
    for (const variant of matching) {
      if (seen.has(variant.id)) continue;
      seen.add(variant.id);
      items.push({ product, variantId: variant.id === product.id ? null : variant.id });
    }
  }
  return items;
}

/** All the cards a query matches, in order. */
export function runQuery(
  products: readonly Product[],
  index: SearchIndex,
  query: CatalogueQuery,
  tree: CategoryGroup[],
  /**
   * Dollars by the rate table the cards print with (`storefrontRates`, as the
   * server passes it); the display fallback when none is given.
   */
  toUsd: ToUsd = fallbackToUsd,
): CatalogueItem[] {
  const q = query.search?.trim().toLowerCase() ?? "";
  const brands = query.brands ?? [];
  const styles = (query.styles ?? []) as StyleKeyword[];
  const liked = query.liked ? new Set(query.liked) : null;
  const ids = query.ids ? new Set(query.ids) : null;
  const max = query.maxPrice ?? null;
  const gender = query.gender ?? null;

  const inQuery = inCategory(products, query, tree);
  const pick = (matches: ((i: number) => boolean) | null): number[] => {
    const picked: number[] = [];
    for (const i of inQuery) {
      const p = products[i];
      if (brands.length && !brands.includes(p.brand)) continue;
      if (gender && p.gender && p.gender !== gender && p.gender !== "unisex") continue;
      if (!matchesColor(p, query)) continue;
      if (!matchesStyles(p.styleKeywords, styles)) continue;
      if (matches && !matches(i)) continue;
      if (liked && !liked.has(p.id)) continue;
      if (ids && !ids.has(p.id) && !(p.variants ?? []).some((v) => ids.has(v.id))) continue;
      picked.push(i);
    }
    return picked;
  };

  let picked: number[];
  if (!q) {
    picked = pick(null);
  } else if (query.surface === "builder") {
    picked = pick((i) => index.name[i].includes(q) || index.brand[i].includes(q));
  } else {
    // Only signs ("<>&"): no word to look for, so nothing is found — not the
    // whole catalogue, as when nothing is typed (G2-173).
    const exactly = wordsMatcher(index.text, index.brandWords, q, false);
    picked = exactly ? pick(exactly) : [];
    // Nothing: forgive one typo in a brand ("burbery", "new rok").
    if (!picked.length && exactly) picked = pick(wordsMatcher(index.text, index.brandWords, q, true));
    // The whole query as typed first ("M-994" before "1994"); a sort by price
    // or newness still reorders everything.
    const phrase = phraseOf(q);
    const exact = picked.filter((i) => index.text[i].includes(phrase));
    if (exact.length && exact.length < picked.length) {
      const first = new Set(exact);
      picked = [...exact, ...picked.filter((i) => !first.has(i))];
    }
  }

  // The builder expands colours on the ids its own colour list names; with
  // none picked by id there is nothing to expand.
  let items = cards(picked.map((i) => products[i]), query.colors ?? []);
  // "Under $X": by the price each card prints, after the colours are expanded —
  // a colour card prints its own row's price. A card with no price is not under anything.
  if (max !== null) {
    items = items.filter(({ product, variantId }) => {
      const usd = cardUsd(product, variantId, toUsd);
      return usd !== null && usd <= max;
    });
  }
  return sorted(items, query, toUsd);
}

/**
 * Brands for the brand filter: every brand on Browse; on the builder, the
 * brands of the category it is showing.
 */
export function brandsFor(products: readonly Product[], query: CatalogueQuery, tree: CategoryGroup[]): string[] {
  const at = query.surface === "builder" ? inCategory(products, query, tree) : products.map((_, i) => i);
  return [...new Set(at.map((i) => products[i].brand))].sort();
}
