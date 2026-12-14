/**
 * The catalogue's landing pages: one per brand, per category group and per
 * subcategory, each a server-rendered list of its products with its own title,
 * text and canonical.
 *
 * These are what a search for "timberland boots" or "balenciaga sneakers" can
 * land on. Before them the only lists were `/browse?brand=…` filter states — one
 * client page, empty in its HTML, with the homepage as its canonical.
 *
 * Everything is derived from the catalogue as it is: a brand gets a page as
 * soon as it has a product, and the page is offered to search engines once it
 * has enough of them to be worth one (`LANDING_MIN_PRODUCTS`).
 */
import { cache } from "react";
import { dbToProduct, groupVariants, normalizeRetailers, readAllProducts, visibleProducts } from "@/lib/data/db";
import { loadRetailerRules } from "@/lib/server/retailer-domains";
import type { DbProduct } from "@/lib/supabase";
import { callDbFunction } from "@/lib/server/db-function";
import { answersToSubcategories, groupForProduct, resolveSubcategory, type CategoryGroup } from "@/lib/categories";
import { loadCategoryTree } from "@/lib/server/category-tree";
import { hiddenListedPieces, type HiddenPiece } from "@/lib/server/hidden-pieces";
import { landingNumbers } from "@/lib/landing-numbers";
import {
  BRAND_LINES,
  brandPath,
  brandSubcategoryPath,
  categoryPath,
  isTwinSubcategory,
  landingSlug,
  subcategoryPath,
} from "@/lib/landing-paths";
import { displayedPriceLabel, landingTitle } from "@/lib/seo";
import { storefrontRates } from "@/lib/server/fx";
import { formatCount, hasPrice, isRealPrice, itemPrice } from "@/lib/price";
import { DISPLAY_FALLBACK_RATES, fallbackToUsd, ratesToUsd } from "@/lib/currency";
import { pluralUk } from "@/lib/i18n/locale";
import { ukCategory } from "@/lib/i18n/catalog-uk";
import type { Product } from "@/lib/types";

/** Fewer products than this and the page is kept out of the index: too thin to rank, too thin to be worth landing on. */
export const LANDING_MIN_PRODUCTS = 6;

/**
 * How many products one page of a landing lists. The rest are on ?page=2,
 * ?page=3… (G2-97): a brand page with every product was up to 66 MB of HTML.
 */
export const LANDING_MAX_PRODUCTS = 96;

/** The address of page `n` of a landing: the page itself for the first, `?page=n` after it. */
export function landingPagePath(path: string, n: number): string {
  return n > 1 ? `${path}?page=${n}` : path;
}

/**
 * The page number a route was given: `/brands/x?page=3` reaches the page as
 * `/brands/x/page/3` (next.config rewrites). Anything but a whole number from
 * 2 up is not a page — the first page has no number in its address.
 */
export function landingPageNumber(raw: string): number | undefined {
  return /^[1-9][0-9]{0,4}$/.test(raw) && Number(raw) >= 2 ? Number(raw) : undefined;
}

export type LandingKind = "brand" | "category" | "subcategory" | "brand-subcategory";

export interface LandingLink {
  name: string;
  /** The name in Ukrainian, when it differs: a category's, not a brand's (G2-84). */
  nameUk?: string;
  path: string;
  count: number;
}

export interface Landing {
  kind: LandingKind;
  name: string;
  path: string;
  /** The group a subcategory sits in; the brand of a line or of a brand's subcategory. */
  parent?: { name: string; path: string };
  /** A brand's lines — "adidas Originals" on the adidas page (BRAND_LINES). */
  lines?: LandingLink[];
  /** The subcategory a page is about, with its group. */
  facet?: { label: string; groupId: string };
  /**
   * The products this page lists, newest first: `LANDING_MAX_PRODUCTS` of
   * them, from the `pageNo`-th lot. Empty in lists of pages (`allLandings`) —
   * only the page being built reads its products.
   */
  products: Product[];
  /** How many products the page covers, over all its pages. */
  count: number;
  /** Which page of the landing this is, from 1 (G2-97). */
  pageNo: number;
  /** How many pages its products take, `LANDING_MAX_PRODUCTS` each; at least 1. */
  pages: number;
  /** When the newest of them last changed. */
  changed?: string;
  /** The newest of them with a photo — the page's preview image. */
  cover?: { name: string; imageUrl: string };
  indexable: boolean;
  /** The /browse filter state showing the same products, for "see all". */
  browseHref: string;
  /** Its products, grouped by brand × category × subcategory. */
  facets: Facet[];
  /** Which products it covers, as the database is asked for them. */
  selection: Selection;
  /** The numbers its text quotes; on the page being built. */
  stats?: LandingStats;
}

// ── What the pages are made of ──────────────────────────────────────────────
//
// The pages used to be cut out of the whole catalogue, read for every build:
// 18 requests and 32 MB for a page of a few dozen products (G2-57). Now the
// database answers two small questions instead (migration 042):
//
//   * facets — how many listed products each brand × category × subcategory
//     has. Every count, every list of pages (/brands, the sitemap, the links at
//     the foot of a page) and which pages exist come from these;
//   * one page — its products, and the few numbers its opening text quotes.
//
// Which products belong to which page is still decided here, by the same
// rules as before (slugs, brand lines, the category tree): the facets carry
// the raw brand and category values, and a page asks the database for the
// combinations that make it up. Without migration 042 everything is computed
// from the whole catalogue as before.

/** Listed products sharing one brand spelling, category value and subcategory label. */
export interface Facet {
  brand: string;
  category: string;
  /** As stored: null, "" or a label. */
  sub: string | null;
  count: number;
  /**
   * The database's rows behind it, when some of them are hidden (G2-125):
   * the page's products are paged by rows, so its pages are counted by them.
   */
  rows?: number;
  /** When the newest of them last changed. */
  changed?: string;
}

/** The numbers a page's opening text quotes, over every product it covers. */
export interface LandingStats {
  /** The cheapest priced piece, newest first among equals: [price, currency]. */
  low?: [number, string];
  /** The dearest: [priceMax || priceMin, currency]. */
  high?: [number, string];
  /**
   * The cards that may be the cheapest on the page (G2-110): every card of a
   * page that fits on one screen, or the few the database ranks cheapest
   * (goo_landing_cheapest, migration 052). When present, "from $X" is the
   * cheapest of them by the card's own rule (`itemPrice`), not `low`.
   */
  cards?: Product[];
  /** Pieces per shop, by the name the first shop link shows. */
  stores: Map<string, number>;
  /** Pieces per gender. */
  genders: Map<string, number>;
}

const NO_STATS: LandingStats = { stores: new Map(), genders: new Map() };

/**
 * The facets and the category tree, read once per render. Without migration
 * 042 the whole catalogue too, to cut pages from as before.
 */
export const loadLandingCatalog = cache(
  async (): Promise<{ facets: Facet[]; tree: CategoryGroup[]; fallback: Product[] | null; hidden: HiddenPiece[] }> => {
    const [rows, tree, hidden] = await Promise.all([
      callDbFunction<[string, string, string | null, number, string][]>("goo_landing_facets"),
      loadCategoryTree(),
      hiddenListedPieces(),
    ]);
    if (rows) {
      const facets = rows.map(([brand, category, sub, count, changed]) => ({ brand, category, sub, count, changed }));
      return { facets: withoutHidden(facets, hidden), tree: tree.groups, fallback: null, hidden };
    }
    const { products, error } = await readAllProducts();
    if (error) throw new Error(`Could not read the catalogue: ${error}`);
    // The cards the catalogue shows, so a page counts and lists what its
    // "See all" link does (G2-125).
    const cards = groupVariants(visibleProducts(products));
    return { facets: facetsOf(cards), tree: tree.groups, fallback: cards.sort(newestFirst), hidden: [] };
  },
);

/**
 * The facets less the listed pieces the storefront hides (G2-125), so a page
 * counts the cards its "See all" catalogue shows. A facet left with none goes.
 */
function withoutHidden(facets: Facet[], hidden: HiddenPiece[]): Facet[] {
  if (!hidden.length) return facets;
  const less = new Map<string, number>();
  for (const h of hidden) {
    const key = JSON.stringify([h.brand, h.category, h.sub]);
    less.set(key, (less.get(key) ?? 0) + 1);
  }
  return facets
    .map((f) => {
      const n = less.get(JSON.stringify([f.brand, f.category, f.sub]));
      return n ? { ...f, count: f.count - n, rows: f.count } : f;
    })
    .filter((f) => f.count > 0);
}

/** How many of a page's pieces the storefront hides: what the database's count has over the cards. */
function hiddenIn(selection: Selection, hidden: HiddenPiece[]): number {
  const brands = selection.brands && new Set(selection.brands);
  const pairs = selection.pairs && new Set(selection.pairs.map((v) => JSON.stringify(v)));
  return hidden.filter(
    (h) => (!brands || brands.has(h.brand)) && (!pairs || pairs.has(JSON.stringify([h.category, h.sub])))
  ).length;
}

/** The facets of a list of products — what goo_landing_facets counts. */
function facetsOf(products: Product[]): Facet[] {
  const out = new Map<string, Facet>();
  for (const p of products) {
    const sub = p.subcategory ?? null;
    const key = JSON.stringify([p.brand, p.category, sub]);
    const f = out.get(key) ?? { brand: p.brand, category: p.category, sub, count: 0 };
    f.count += 1;
    f.changed = laterOf(f.changed, p.updatedAt ?? p.createdAt);
    out.set(key, f);
  }
  return [...out.values()];
}

function laterOf(a: string | undefined, b: string | undefined): string | undefined {
  if (!a || !b) return a || b;
  return Date.parse(b) > Date.parse(a) ? b : a;
}

function newestFirst(a: Product, b: Product): number {
  return (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.name.localeCompare(b.name);
}

const subOf = (f: Facet) => f.sub ?? undefined;
const sum = (facets: Facet[]) => facets.reduce((n, f) => n + f.count, 0);
const rowsOf = (facets: Facet[]) => facets.reduce((n, f) => n + (f.rows ?? f.count), 0);


/** How many of a long page's cheapest cards the database sends (G2-110): the card's rule picks among them. */
const CHEAPEST_CANDIDATES = 8;

const pagesFor = (count: number) => Math.max(1, Math.ceil(count / LANDING_MAX_PRODUCTS));

/** The spelling a brand is shown with: the most common one among its products. */
function brandName(facets: Facet[]): string {
  const counts = new Map<string, number>();
  for (const f of facets) counts.set(f.brand, (counts.get(f.brand) ?? 0) + f.count);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

interface BrandGroup {
  name: string;
  /** Its own facets and, for a brand with lines, theirs too. */
  facets: Facet[];
  count: number;
  /** For a line: the brand it belongs to. */
  parent?: string;
  /** For a brand: its lines that have products. */
  lines: LandingLink[];
}

/**
 * Brands by slug. "Adidas" and "adidas" are one brand. A line in BRAND_LINES
 * keeps a page of its own and is folded into its parent's as well.
 */
function brandGroups(facets: Facet[]): Map<string, BrandGroup> {
  const groups = new Map<string, BrandGroup>();
  for (const f of facets) {
    const slug = landingSlug(f.brand ?? "");
    if (!slug) continue;
    const g = groups.get(slug) ?? { name: "", facets: [], count: 0, lines: [] };
    g.facets.push(f);
    g.count += f.count;
    groups.set(slug, g);
  }
  for (const g of groups.values()) g.name = brandName(g.facets);

  for (const [lineSlug, { parent, parentName }] of Object.entries(BRAND_LINES)) {
    const line = groups.get(lineSlug);
    if (!line) continue;
    const head = groups.get(parent) ?? { name: parentName, facets: [], count: 0, lines: [] };
    head.facets = [...head.facets, ...line.facets];
    head.count += line.count;
    head.lines.push({ name: line.name, path: brandPath(line.name), count: line.count });
    groups.set(parent, head);
    line.parent = head.name;
  }
  return groups;
}

/** Which products a page covers: brand spellings and [category, subcategory] pairs; unset means any. */
interface Selection {
  brands?: string[];
  pairs?: [string, string | null][];
}

function selectionOf(facets: Facet[], by: { brand?: boolean; pair?: boolean }): Selection {
  const uniq = <T>(list: T[]) => [...new Map(list.map((v) => [JSON.stringify(v), v])).values()];
  return {
    ...(by.brand ? { brands: uniq(facets.map((f) => f.brand)) } : {}),
    ...(by.pair ? { pairs: uniq(facets.map((f): [string, string | null] => [f.category, f.sub])) } : {}),
  };
}

/**
 * A page as listed: what it is, how many products it covers and whether it is
 * indexed. `products` and `stats` are filled in only for the page being built
 * (`withProducts`); lists of pages (/brands, the sitemap) leave them empty.
 *
 * A page is offered to search engines once it has enough products — and, for
 * a page inside another (a brand's boots, a group's subcategory), only when it
 * lists fewer than that page: the same list under two addresses is a duplicate.
 */
function landing(
  kind: LandingKind,
  name: string,
  path: string,
  facets: Facet[],
  browseHref: string,
  selection: Selection,
  extra: Partial<Pick<Landing, "parent" | "lines" | "facet">> & { outerCount?: number } = {},
): Landing {
  const { outerCount, ...rest } = extra;
  const count = sum(facets);
  const indexable = count >= LANDING_MIN_PRODUCTS && (outerCount === undefined || count < outerCount);
  const changed = facets.reduce<string | undefined>((at, f) => laterOf(at, f.changed), undefined);
  return { kind, name, path, products: [], count, pageNo: 1, pages: pagesFor(rowsOf(facets)), changed, facets, selection, indexable, browseHref, ...rest };
}

const browseQuery = (params: Record<string, string>) =>
  `/browse?${new URLSearchParams({ view: "pieces", ...params })}`;

/**
 * A group's page and a subcategory's page list what their "See all" link
 * (`/browse?category=…`, `/browse?subcat=…`) lists: the catalogue's rule,
 * where a piece with no subcategory of its own answers to its whole category
 * (G2-125). They used to count only the pieces filed under the subcategory —
 * `/c/tops/t-shirts` said 926 pieces and its catalogue 978, the 53 tops not
 * filed under any subcategory yet (and one filed under Boots).
 */
function inGroup(f: Facet, group: CategoryGroup, tree: CategoryGroup[]): boolean {
  return answersToSubcategories(f.category, f.sub, group.items.map((i) => i.label), tree);
}

function inSubcategory(f: Facet, label: string, tree: CategoryGroup[]): boolean {
  return answersToSubcategories(f.category, f.sub, [label], tree);
}

/**
 * Whether any piece is filed under the subcategory itself. A subcategory page
 * exists only then: the pieces that merely answer to it (no subcategory yet)
 * would otherwise give every empty label — Corsets, Bralettes — a page of
 * tops that are not that.
 */
function filedUnder(facets: Facet[], label: string, tree: CategoryGroup[]): boolean {
  return facets.some((f) => resolveSubcategory(f.category, subOf(f), tree) === label);
}

/** The subcategories the facets fall into, each with its group and facets, biggest first. */
function subcategoriesOf(
  facets: Facet[],
  tree: CategoryGroup[],
): { label: string; group: CategoryGroup; facets: Facet[]; count: number }[] {
  const out = new Map<string, { label: string; group: CategoryGroup; facets: Facet[]; count: number }>();
  for (const f of facets) {
    const group = groupForProduct(f.category, subOf(f), tree);
    const label = resolveSubcategory(f.category, subOf(f), tree);
    if (!group || !label) continue;
    const key = `${group.id}/${label}`;
    const entry = out.get(key) ?? { label, group, facets: [], count: 0 };
    entry.facets.push(f);
    entry.count += f.count;
    out.set(key, entry);
  }
  return [...out.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function brandPage(g: BrandGroup): Landing {
  return landing("brand", g.name, brandPath(g.name), g.facets, browseQuery({ brand: g.name }), selectionOf(g.facets, { brand: true }), {
    ...(g.parent ? { parent: { name: g.parent, path: brandPath(g.parent) } } : {}),
    ...(g.lines.length ? { lines: g.lines } : {}),
  });
}

/**
 * A brand's subcategory as its "See all" (`/browse?brand=…&subcat=…`) lists
 * it: the brand's pieces that answer to the label, those with no
 * subcategory of their own too (G2-125).
 */
function brandSub(g: BrandGroup, sub: { label: string; group: CategoryGroup }, tree: CategoryGroup[]) {
  const facets = g.facets.filter((f) => inSubcategory(f, sub.label, tree));
  return { ...sub, facets, count: sum(facets) };
}

/**
 * The brand's subcategory its address `/brands/<brand>/<subSlug>` names, or
 * undefined when none of the brand's pieces is filed under it — then that
 * address is a 404, and no link may lead there (G2-170).
 */
function brandSubBySlug(g: BrandGroup, subSlug: string, tree: CategoryGroup[]) {
  const sub = subcategoriesOf(g.facets, tree).find((s) => landingSlug(s.label) === subSlug);
  return sub && brandSub(g, sub, tree);
}

function brandSubPage(g: BrandGroup, sub: { label: string; group: CategoryGroup; facets: Facet[] }): Landing {
  return landing(
    "brand-subcategory",
    `${g.name} ${sub.label}`,
    brandSubcategoryPath(g.name, sub.label),
    sub.facets,
    browseQuery({ brand: g.name, subcat: sub.label }),
    selectionOf(sub.facets, { brand: true, pair: true }),
    {
      parent: { name: g.name, path: brandPath(g.name) },
      facet: { label: sub.label, groupId: sub.group.id },
      outerCount: g.count,
    },
  );
}

function categoryPage(group: CategoryGroup, facets: Facet[]): Landing {
  return landing("category", group.label, categoryPath(group.id), facets, browseQuery({ category: group.id }), selectionOf(facets, { pair: true }));
}

// A subcategory named like its group ("Dresses" in Dresses, `isTwinSubcategory`
// in landing-paths.ts) gets no page (G2-132): its address answers 308 to the
// group, and the sitemap and the subcategory chips leave it out.

/** The group's address when `/c/<groupId>/<slug>` is its twin (G2-132), else undefined. */
export async function twinSubcategoryRedirect(groupId: string, slug: string): Promise<string | undefined> {
  const { tree } = await loadLandingCatalog();
  const group = tree.find((g) => g.id === groupId);
  const item = group?.items.find((i) => landingSlug(i.label) === slug);
  return group && item && isTwinSubcategory(group, item.label) ? categoryPath(group.id) : undefined;
}

function subcategoryPage(group: CategoryGroup, label: string, facets: Facet[], groupCount: number): Landing {
  return landing("subcategory", label, subcategoryPath(group.id, label), facets, browseQuery({ subcat: label }), selectionOf(facets, { pair: true }), {
    parent: { name: group.label, path: categoryPath(group.id) },
    facet: { label, groupId: group.id },
    outerCount: groupCount,
  });
}

// ── One page's products ─────────────────────────────────────────────────────

type PageAnswer = {
  count: number;
  products: DbProduct[];
  siblings: DbProduct[];
  low: [number, string | null] | null;
  high: [number, string | null] | null;
  cover: { name: string; imageUrl: string } | null;
  stores: [string, unknown, string | null, boolean, number][];
  genders: [string, number][];
};

/**
 * Page `pageNo` of a landing with its products — `LANDING_MAX_PRODUCTS` of
 * them, newest first, as the page shows them — and the numbers its text
 * quotes, over all it covers. One request (goo_landing_page_part, migration
 * 051); `undefined` past the last page.
 */
async function withProducts(page: Landing, pageNo = 1): Promise<Landing | undefined> {
  if (pageNo > page.pages) return undefined;
  const limit = LANDING_MAX_PRODUCTS;
  const offset = (pageNo - 1) * limit;
  const { fallback, hidden } = await loadLandingCatalog();
  if (fallback) return withProductsFrom(page, fallback, pageNo);

  const args = { p_brands: page.selection.brands ?? null, p_pairs: page.selection.pairs ?? null };
  // The rules name the stores the page's text and cards quote (normalizeRetailers).
  // A page past one screen also asks for its cheapest cards (G2-110): the
  // cheapest may sit on another page. Ranked with the rates the page prints with.
  const cheapestRows =
    page.pages > 1
      ? storefrontRates().then(({ rates }) =>
          callDbFunction<DbProduct[]>("goo_landing_cheapest", { ...args, p_rates: rates, p_limit: CHEAPEST_CANDIDATES }),
        )
      : Promise.resolve(null);
  const [first, cheapest] = await Promise.all([
    callDbFunction<PageAnswer>("goo_landing_page_part", { ...args, p_limit: limit, p_offset: offset }),
    cheapestRows,
    loadRetailerRules(),
  ]);
  let answer = first;
  // A database without migration 051: the first pages up to this one, this one cut off in Node.
  if (!answer) {
    answer = await callDbFunction<PageAnswer>("goo_landing_page", { ...args, p_limit: offset + limit });
    if (answer) answer = { ...answer, products: answer.products.slice(offset) };
  }
  if (!answer) throw new Error("goo_landing_page is not in the database");
  // The facets were counted a moment before; past the real last page is no page.
  // The database counts the pieces the grid hides too; the page says how many
  // cards it lists, as its catalogue does (G2-125).
  const { count, pages } = landingNumbers(answer.count, hiddenIn(page.selection, hidden), LANDING_MAX_PRODUCTS);
  if (pageNo > pages) return undefined;

  // A product of a colour group carries every colour, as on the storefront.
  const byGroup = new Map<string, Product>();
  // Only colours with a photo, or a primary without one brings the white tile back.
  for (const p of groupVariants(visibleProducts(answer.siblings.map(dbToProduct)))) {
    if (p.variantGroupId) byGroup.set(p.variantGroupId, p);
  }
  // A piece without a photo is a white tile (G2-85): left out of the grid.
  const products = visibleProducts(answer.products.map(dbToProduct))
    .map((p) => (p.variantGroupId && byGroup.get(p.variantGroupId)) || p)
    .sort(newestFirst);

  const stores = new Map<string, number>();
  for (const [brand, name, host, official, n] of answer.stores) {
    // The name the storefront shows for this link (normalizeRetailers).
    const shown = normalizeRetailers(
      [{ name: name as string, url: host ? `https://${host}/` : "", isOfficial: official } as Product["retailers"][number]],
      brand,
    )[0]?.name;
    if (shown) stores.set(shown, (stores.get(shown) ?? 0) + n);
  }
  const price = (v: [number, string | null] | null): [number, string] | undefined =>
    v ? [Number(v[0]), v[1] ?? "USD"] : undefined;

  // One screen: its cards are all the cards. Past it: the database's few, or
  // (a database without migration 052, or none of the few left once photos
  // are checked here) none — then `low` as before.
  const few = cheapest ? visibleProducts(cheapest.map(dbToProduct)) : [];
  const cards = pages === 1 ? products : few.length ? few : undefined;

  return {
    ...page,
    count,
    pageNo,
    pages,
    products,
    ...(answer.cover ? { cover: answer.cover } : {}),
    stats: { low: price(answer.low), high: price(answer.high), cards, stores, genders: new Map(answer.genders) },
  };
}

/** `withProducts` from the whole catalogue (newest first), for a database without migration 042. */
function withProductsFrom(page: Landing, catalogue: Product[], pageNo: number): Landing | undefined {
  const brands = page.selection.brands && new Set(page.selection.brands);
  const pairs = page.selection.pairs && new Set(page.selection.pairs.map((v) => JSON.stringify(v)));
  const all = catalogue.filter(
    (p) =>
      (!brands || brands.has(p.brand)) &&
      (!pairs || pairs.has(JSON.stringify([p.category, p.subcategory ?? null]))),
  );
  const priced = all.filter((p) => isRealPrice(p.priceMin, p.currency, fallbackToUsd));
  const low = priced.length ? priced.reduce((a, b) => (a.priceMin <= b.priceMin ? a : b)) : undefined;
  const high = priced.length
    ? priced.reduce((a, b) => ((a.priceMax || a.priceMin) >= (b.priceMax || b.priceMin) ? a : b))
    : undefined;
  const tally = (key: (p: Product) => string | undefined) => {
    const m = new Map<string, number>();
    for (const p of all) {
      const v = key(p);
      if (v) m.set(v, (m.get(v) ?? 0) + 1);
    }
    return m;
  };
  const cover = all.find((p) => p.imageUrl);
  const pages = pagesFor(all.length);
  if (pageNo > pages) return undefined;
  return {
    ...page,
    count: all.length,
    pageNo,
    pages,
    products: all.slice((pageNo - 1) * LANDING_MAX_PRODUCTS, pageNo * LANDING_MAX_PRODUCTS),
    ...(cover ? { cover: { name: cover.name, imageUrl: cover.imageUrl } } : {}),
    stats: {
      low: low && [low.priceMin, low.currency],
      high: high && [high.priceMax || high.priceMin, high.currency],
      cards: visibleProducts(all),
      stores: tally((p) => p.retailers?.[0]?.name),
      genders: tally((p) => p.gender),
    },
  };
}

// ── The pages ───────────────────────────────────────────────────────────────

// Each takes the page number (G2-97); past the last page the answer is `undefined`.

export async function brandLanding(slug: string, pageNo = 1): Promise<Landing | undefined> {
  const { facets } = await loadLandingCatalog();
  const g = brandGroups(facets).get(slug);
  return g?.count ? withProducts(brandPage(g), pageNo) : undefined;
}

export async function brandSubcategoryLanding(slug: string, subSlug: string, pageNo = 1): Promise<Landing | undefined> {
  const { facets, tree } = await loadLandingCatalog();
  const g = brandGroups(facets).get(slug);
  if (!g) return undefined;
  const sub = brandSubBySlug(g, subSlug, tree);
  return sub ? withProducts(brandSubPage(g, sub), pageNo) : undefined;
}

export async function categoryLanding(groupId: string, pageNo = 1): Promise<Landing | undefined> {
  const { facets, tree } = await loadLandingCatalog();
  const group = tree.find((g) => g.id === groupId);
  if (!group) return undefined;
  const inThis = facets.filter((f) => inGroup(f, group, tree));
  if (!inThis.length) return pageNo === 1 ? categoryPage(group, inThis) : undefined;
  return withProducts(categoryPage(group, inThis), pageNo);
}

export async function subcategoryLanding(groupId: string, slug: string, pageNo = 1): Promise<Landing | undefined> {
  const { facets, tree } = await loadLandingCatalog();
  const group = tree.find((g) => g.id === groupId);
  const item = group?.items.find((i) => landingSlug(i.label) === slug);
  if (!group || !item || isTwinSubcategory(group, item.label)) return undefined;
  const inThis = facets.filter((f) => inGroup(f, group, tree));
  const list = inThis.filter((f) => inSubcategory(f, item.label, tree));
  const page = subcategoryPage(group, item.label, list, sum(inThis));
  if (!filedUnder(list, item.label, tree)) return pageNo === 1 ? { ...page, count: 0 } : undefined;
  return withProducts(page, pageNo);
}

/**
 * Every landing page with at least one product — the brand index, the sitemap
 * and the Journal's links list them. Counts only: `products` is empty.
 */
export async function allLandings(): Promise<Landing[]> {
  const { facets, tree } = await loadLandingCatalog();
  return landingsFrom(facets, tree);
}

/**
 * How many pieces and brands the catalogue shows (G2-176): the homepage, /brands
 * and /sitemap-page all quote these. Pieces are the cards /browse lists — one
 * per colour group, those without a photo left out (G2-125); brands are the
 * brand pages /brands lists — one per brand with at least one such piece,
 * "Adidas" and "adidas" one. Pure, for a check without a database.
 */
export function catalogueCountsFrom(facets: Facet[]): { pieces: number; brands: number } {
  return { pieces: sum(facets), brands: brandGroups(facets).size };
}

/** `catalogueCountsFrom` the catalogue as it is. Zeros when it cannot be read: the pages then leave the numbers out. */
export async function catalogueCounts(): Promise<{ pieces: number; brands: number }> {
  try {
    return catalogueCountsFrom((await loadLandingCatalog()).facets);
  } catch (e) {
    console.error("[landing] catalogueCounts:", e instanceof Error ? e.message : e);
    return { pieces: 0, brands: 0 };
  }
}

/** `allLandings` for given facets: pure, so it can be checked without a database. */
export function landingsFrom(facets: Facet[], tree: CategoryGroup[]): Landing[] {
  const out: Landing[] = [];
  for (const g of brandGroups(facets).values()) {
    out.push(brandPage(g));
    for (const sub of subcategoriesOf(g.facets, tree)) out.push(brandSubPage(g, brandSub(g, sub, tree)));
  }
  for (const group of tree) {
    const inThis = facets.filter((f) => inGroup(f, group, tree));
    if (!inThis.length) continue;
    const groupCount = sum(inThis);
    out.push(categoryPage(group, inThis));
    for (const item of group.items) {
      const list = inThis.filter((f) => inSubcategory(f, item.label, tree));
      if (isTwinSubcategory(group, item.label)) continue;
      if (filedUnder(list, item.label, tree)) out.push(subcategoryPage(group, item.label, list, groupCount));
    }
  }
  return out;
}

// ── What a page says about its products ─────────────────────────────────────

/**
 * Names in a sentence: "a", "a and b", "a, b and c" — or, when the list is a
 * top few of more, "a, b, c and others".
 */
export function listPhrase(names: string[], others?: string): string {
  if (others) return `${names.join(", ")} and ${others}`;
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Products per value, from the facets; empty values are skipped. */
function tally(facets: Facet[], key: (f: Facet) => string | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const f of facets) {
    const v = key(f);
    if (v) counts.set(v, (counts.get(v) ?? 0) + f.count);
  }
  return counts;
}

/** The most common values, most frequent first. */
function top(counts: Map<string, number>, n: number): string[] {
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([v]) => v);
}

/**
 * Lowest and highest price, as the page prints prices: `rates` is the table
 * the page is rendered with (`storefrontRates`, G2-108), so "from $X" in the
 * description is the cheapest card's price, not a fallback-table guess.
 */
function priceRange(stats: LandingStats, rates?: Record<string, number>): { from: string; to: string } | undefined {
  if (!stats.high) return undefined;
  const low = stats.cards ? cheapestCard(stats.cards, rates ?? DISPLAY_FALLBACK_RATES) : stats.low;
  if (!low) return undefined;
  // A misread "$2" is not where the page's prices start (G2-98); migration 050
  // keeps it out of the numbers, this keeps it out of the text until it runs.
  if (!isRealPrice(low[0], low[1], fallbackToUsd)) return undefined;
  const from = displayedPriceLabel(low[0], low[1], rates);
  // The top comes from the stored prices: below the cheapest card it is no top.
  const toUsd = ratesToUsd(rates ?? DISPLAY_FALLBACK_RATES);
  const [lowUsd, highUsd] = [toUsd(low[0], low[1]), toUsd(stats.high[0], stats.high[1])];
  const to = lowUsd != null && highUsd != null && highUsd < lowUsd ? from : displayedPriceLabel(stats.high[0], stats.high[1], rates);
  return { from, to };
}

/**
 * The lowest price the cards print (G2-110): each card's `itemPrice` — its
 * cheapest store's own price, as `ProductCard` works it out — compared in
 * dollars by the page's rates. A card whose price has no rate prints it in its
 * own currency and is left out, as an offer without a rate never wins there.
 */
export function cheapestCard(cards: Product[], rates: Record<string, number>): [number, string] | undefined {
  const toUsd = ratesToUsd(rates);
  let best: { amount: number; currency: string; usd: number } | undefined;
  for (const card of cards) {
    const offer = itemPrice(card, toUsd);
    if (!hasPrice(offer)) continue;
    const usd = toUsd(offer.amount, offer.currency);
    if (usd == null) continue;
    if (!best || usd < best.usd) best = { ...offer, usd };
  }
  return best && [best.amount, best.currency];
}

export interface LandingCopy {
  title: string;
  heading: string;
  intro: string;
  /** Heading and paragraph for the Ukrainian version of the page (G2-84); the title stays English, as the server renders. */
  uk?: { heading: string; intro: string };
}

/** `listPhrase` in Ukrainian: "a, b і c", "a, b, c та інші". */
export function listPhraseUk(names: string[], others?: string): string {
  if (others) return `${names.join(", ")} та ${others}`;
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} і ${names[names.length - 1]}`;
}

const piecesUk = (n: number) => `${formatCount(n, "uk")} ${pluralUk(n, "річ", "речі", "речей")}`;

/** A price label grouped the Ukrainian way, as the cards print it: "$1,050" → "$1 050" (G2-110). */
const ukGrouping = (label: string) => label.replace(/(\d),(?=\d{3}(?!\d))/g, "$1\u00a0");

/** A category label in Ukrainian, lowercase for the middle of a sentence. */
const kindUk = (label: string) => ukCategory(label).toLowerCase();

/** The Ukrainian page heading: a brand's name stays, a category's is translated. */
export function landingHeadingUk(page: Pick<Landing, "kind" | "name" | "parent" | "facet">): string {
  if (page.kind === "brand") return page.name;
  if (page.kind === "brand-subcategory" && page.parent && page.facet) return `${ukCategory(page.facet.label)} ${page.parent.name}`;
  return ukCategory(page.name);
}

/**
 * Title, heading and the opening paragraph, from the products themselves:
 * how many, what kinds, which brands, the price range and where they're sold.
 * Facts the page can show, not filler — and different for every page, because
 * every page's products are.
 */
export function landingCopy(page: Landing, tree: CategoryGroup[], rates?: Record<string, number>): LandingCopy {
  const { facets, name } = page;
  const stats = page.stats ?? NO_STATS;
  const n = page.count;
  const range = priceRange(stats, rates);
  const prices = range ? (range.from === range.to ? ` at ${range.from}` : `, priced from ${range.from} to ${range.to}`) : "";
  const stores = top(stats.stores, 3);
  const moreStores = stats.stores.size > stores.length ? "others" : undefined;
  const storeBit = stores.length ? ` Sold by ${listPhrase(stores, moreStores)}.` : "";
  const genders = top(new Map([...stats.genders].filter(([g]) => g !== "unisex")), 2);
  const forWhom = genders.length === 2 ? " for men and women" : genders.length === 1 ? ` for ${genders[0]}` : "";
  const forWhomTitle = genders.length === 2 ? " for Men & Women" : genders.length === 1 ? ` for ${genders[0] === "men" ? "Men" : "Women"}` : "";
  // What LandingView adds to the title of page 2 on; the title leaves room for it.
  const reserve = page.pageNo > 1 ? ` — Page ${page.pageNo}` : "";
  const titled = (options: string[], more: string[] = [forWhomTitle, " — Compare Prices"]) =>
    landingTitle(options, more.filter(Boolean), reserve);

  const [fromUk, toUk] = range ? [ukGrouping(range.from), ukGrouping(range.to)] : [];
  const pricesUk = range ? (fromUk === toUk ? ` за ${fromUk}` : `, ціни від ${fromUk} до ${toUk}`) : "";
  const storeBitUk = stores.length ? ` Продають ${listPhraseUk(stores, moreStores ? "інші" : undefined)}.` : "";
  const genderUk = (g: string) => (g === "men" ? "чоловіків" : g === "women" ? "жінок" : g);
  const forWhomUk = genders.length === 2 ? " для чоловіків і жінок" : genders.length === 1 ? ` для ${genderUk(genders[0])}` : "";
  const compareUk = " Порівнюйте ціни в магазинах і купуйте в оригінального продавця.";
  const heading = landingHeadingUk(page);

  if (page.kind === "brand") {
    const kinds = top(tally(facets, (f) => resolveSubcategory(f.category, subOf(f), tree)?.toLowerCase() ?? f.category), 3);
    const kindTitle = kinds.slice(0, 2).map((k) => k.replace(/\b\w/g, (c) => c.toUpperCase()));
    const lines = page.lines?.length ? `, including ${listPhrase(page.lines.map((l) => l.name))}` : "";
    const lineOf = page.parent ? ` — a line of ${page.parent.name}` : "";
    const kindsUk = kinds.map(kindUk);
    return {
      title: titled(
        kindTitle.length ? [kindTitle, kindTitle.slice(0, 1)].map((k) => `${name} ${listPhrase(k).replace(" and ", " & ")}`) : [name],
      ),
      heading: name,
      intro:
        `${n} ${name} ${n === 1 ? "piece" : "pieces"}${lineOf}${lines}${kinds.length ? `, mostly ${listPhrase(kinds)}` : ""}${forWhom}${prices}.` +
        `${storeBit} Compare prices across stores, see how to wear each piece and buy from the original retailer.`,
      uk: {
        heading,
        intro:
          `${piecesUk(n)} ${name}${page.parent ? ` — лінія ${page.parent.name}` : ""}` +
          `${page.lines?.length ? `, зокрема ${listPhraseUk(page.lines.map((l) => l.name))}` : ""}` +
          `${kindsUk.length ? `, здебільшого ${listPhraseUk(kindsUk)}` : ""}${forWhomUk}${pricesUk}.` +
          `${storeBitUk} Порівнюйте ціни в магазинах, дивіться, з чим носити кожну річ, і купуйте в оригінального продавця.`,
      },
    };
  }

  if (page.kind === "brand-subcategory" && page.parent && page.facet) {
    return {
      title: titled([`${name}${forWhomTitle}`, name], [" — Compare Prices"]),
      heading: name,
      intro:
        `${n} ${page.parent.name} ${page.facet.label.toLowerCase()}${forWhom}${prices}.` +
        `${storeBit} Compare prices across stores and buy from the original retailer.`,
      uk: {
        heading,
        intro: `${piecesUk(n)} ${page.parent.name}: ${kindUk(page.facet.label)}${forWhomUk}${pricesUk}.${storeBitUk}${compareUk}`,
      },
    };
  }

  const brandCounts = tally(facets, (f) => f.brand);
  const brands = top(brandCounts, 3);
  const moreBrands = brandCounts.size > brands.length ? "more" : undefined;
  const what = name.toLowerCase();
  const parentBit = page.parent ? ` in ${page.parent.name.toLowerCase()}` : "";
  return {
    // Fewer brands before the suffix goes: "Jeans from Purple Brand, Racer
    // Worldwide® & Polo Ralph Lauren | GOO Fashion" was 75 characters.
    title: titled(brands.length ? [3, 2, 1].filter((k) => k <= brands.length).map((k) => `${name} from ${listPhrase(brands.slice(0, k)).replace(" and ", " & ")}`) : [name]),
    heading: name,
    intro:
      `${n} ${n === 1 ? "piece" : "pieces"} of ${what}${parentBit}${forWhom}${brands.length ? ` from ${listPhrase(brands, moreBrands)}` : ""}${prices}.` +
      `${storeBit} Compare prices across stores and buy from the original retailer.`,
    uk: {
      heading,
      intro:
        `${piecesUk(n)} у категорії «${ukCategory(name)}»${page.parent ? ` (${kindUk(page.parent.name)})` : ""}${forWhomUk}` +
        `${brands.length ? ` від ${listPhraseUk(brands, moreBrands ? "інших" : undefined)}` : ""}${pricesUk}.${storeBitUk}${compareUk}`,
    },
  };
}

/**
 * `landingCopy` with what a page renders with: the category tree and the rate
 * table the page prints its prices with (`storefrontRates`, G2-108). The
 * rates are the root layout's — cached, and given up on after 3 s — so this
 * asks the provider nothing new.
 */
export async function landingPageCopy(page: Landing): Promise<LandingCopy> {
  const [{ tree }, { rates }] = await Promise.all([loadLandingCatalog(), storefrontRates()]);
  return landingCopy(page, tree, rates);
}

/**
 * Pages to link to from this one: a brand's lines and the kinds of thing it
 * makes; a category's subcategories and its biggest brands; a subcategory's
 * neighbours and the brands that make it.
 */
export interface RelatedSection {
  title: string;
  /** The title in Ukrainian (G2-84). */
  titleUk: string;
  links: LandingLink[];
}

export async function relatedLinks(page: Landing): Promise<RelatedSection[]> {
  const { facets, tree } = await loadLandingCatalog();
  const brands = brandGroups(facets);
  const sections: RelatedSection[] = [];

  if (page.kind === "brand" || page.kind === "brand-subcategory") {
    const brandSlug = landingSlug(page.kind === "brand" ? page.name : (page.parent?.name ?? ""));
    const g = brands.get(brandSlug);
    if (!g) return sections;
    if (page.kind === "brand" && g.lines.length) sections.push({ title: "Lines", titleUk: "Лінії", links: g.lines });
    const subs = subcategoriesOf(g.facets, tree)
      .filter((s) => s.label !== page.facet?.label)
      .map((s) => ({
        name: s.label,
        nameUk: ukCategory(s.label),
        path: brandSubcategoryPath(g.name, s.label),
        count: brandSub(g, s, tree).count,
      }));
    if (subs.length) {
      sections.push({
        title: page.kind === "brand" ? "Shop by category" : `More from ${g.name}`,
        titleUk: page.kind === "brand" ? "За категоріями" : `Більше від ${g.name}`,
        links: subs,
      });
    }
    if (page.kind === "brand-subcategory" && page.facet) {
      const all = facets.filter((f) => inSubcategory(f, page.facet!.label, tree));
      // A twin subcategory has no page of its own: "All dresses" is the group's page (G2-132).
      const facetGroup = tree.find((t) => t.id === page.facet!.groupId);
      const twin = facetGroup && isTwinSubcategory(facetGroup, page.facet.label) ? facetGroup : undefined;
      sections.push({
        title: "See also",
        titleUk: "Дивіться також",
        links: [
          {
            name: `All ${page.facet.label.toLowerCase()}`,
            nameUk: `Усі ${kindUk(page.facet.label)}`,
            path: twin ? categoryPath(twin.id) : subcategoryPath(page.facet.groupId, page.facet.label),
            count: twin ? sum(facets.filter((f) => inGroup(f, twin, tree))) : sum(all),
          },
          { name: `All ${g.name}`, nameUk: `Усе від ${g.name}`, path: brandPath(g.name), count: g.count },
        ],
      });
    }
    return sections;
  }

  const group = tree.find((g) => categoryPath(g.id) === (page.parent?.path ?? page.path));
  if (group && page.kind === "category") {
    // Each link counts what its page counts (G2-125).
    const subs = subcategoriesOf(page.facets, tree)
      .filter((s) => !isTwinSubcategory(group, s.label))
      .map((s) => ({
        name: s.label,
        nameUk: ukCategory(s.label),
        path: subcategoryPath(group.id, s.label),
        count: sum(page.facets.filter((f) => inSubcategory(f, s.label, tree))),
      }));
    if (subs.length) sections.push({ title: `${group.label} by type`, titleUk: `${ukCategory(group.label)}: за типом`, links: subs });
  }
  if (group && page.kind === "subcategory") {
    const inThis = facets.filter((f) => inGroup(f, group, tree));
    const siblings = subcategoriesOf(inThis, tree)
      .filter((s) => s.label !== page.name && !isTwinSubcategory(group, s.label))
      .map((s) => ({
        name: s.label,
        nameUk: ukCategory(s.label),
        path: subcategoryPath(group.id, s.label),
        count: sum(inThis.filter((f) => inSubcategory(f, s.label, tree))),
      }));
    if (siblings.length) {
      sections.push({ title: `More ${group.label.toLowerCase()}`, titleUk: `Більше: ${kindUk(group.label)}`, links: siblings });
    }
  }

  // Brands of this page's products: on a subcategory, straight to that brand's
  // pieces of it ("Timberland Boots"), elsewhere to the brand.
  const counts = new Map<string, number>();
  for (const f of page.facets) {
    const slug = landingSlug(f.brand ?? "");
    if (slug) counts.set(slug, (counts.get(slug) ?? 0) + f.count);
  }
  const brandLinks = [...counts.entries()]
    .flatMap(([slug, count]) => {
      const g = brands.get(slug);
      const name = g?.name ?? slug;
      if (page.kind !== "subcategory") return [{ name, path: brandPath(name), count }];
      // A brand whose pieces here only answer to the subcategory (tops with no
      // subcategory of their own on /c/tops/bralettes) has no page of it: the
      // link would be a 404 (G2-170). The link counts what its page counts.
      const sub = g && brandSubBySlug(g, landingSlug(page.name), tree);
      return sub?.count ? [{ name, path: brandSubcategoryPath(name, page.name), count: sub.count }] : [];
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12);
  if (brandLinks.length) sections.push({ title: "Brands", titleUk: "Бренди", links: brandLinks });
  return sections;
}
