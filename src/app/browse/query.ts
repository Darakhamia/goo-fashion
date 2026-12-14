/**
 * The catalogue's filters as the URL names them, and the pieces query they
 * make (G2-56). Shared by the page (app/browse/page.tsx), which answers the
 * first screen on the server, and the client (BrowseClient), which asks
 * /api/products/list for every page after it: the two build the same query
 * from the same link, so the client finds the server's answer under its key.
 */
import type { ColorGroup, Gender, Season, StyleKeyword } from "@/lib/types";
import { DEFAULT_CATEGORY_GROUPS, type CategoryGroup } from "@/lib/categories";
import { stylesFromParam } from "@/lib/style-keywords";
import { seasonsFromParam } from "@/lib/seasons";
import type { CatalogueQuery } from "@/lib/catalogue/query";
import { LONGEST_SEARCH } from "@/lib/catalogue/search";

export type View = "outfits" | "pieces";
export type SortOption = "featured" | "price-asc" | "price-desc" | "newest";

export const DEFAULT_COLOR_GROUPS: ColorGroup[] = [
  { id: 1,  name: "White",      hexCode: "#ffffff", sortOrder: 1 },
  { id: 2,  name: "Multicolor", hexCode: "#multicolor", sortOrder: 2 },
  { id: 3,  name: "Brown",      hexCode: "#7a4f35", sortOrder: 3 },
  { id: 4,  name: "Pink",       hexCode: "#e8698a", sortOrder: 4 },
  { id: 5,  name: "Yellow",     hexCode: "#f5c518", sortOrder: 5 },
  { id: 6,  name: "Orange",     hexCode: "#e87722", sortOrder: 6 },
  { id: 7,  name: "Grey",       hexCode: "#808080", sortOrder: 7 },
  { id: 8,  name: "Black",      hexCode: "#111111", sortOrder: 8 },
  { id: 9,  name: "Green",      hexCode: "#2d6a3f", sortOrder: 9 },
  { id: 10, name: "Red",        hexCode: "#c0392b", sortOrder: 10 },
  { id: 11, name: "Violet",     hexCode: "#7b3fa0", sortOrder: 11 },
  { id: 12, name: "Blue",       hexCode: "#1a47a0", sortOrder: 12 },
  { id: 13, name: "Beige",      hexCode: "#d4c5a9", sortOrder: 13 },
];

/**
 * Every parameter the catalogue reads and writes. Anything else in the address
 * — `utm_*`, `gclid`, `fbclid` — is the visitor's, and is kept when the
 * catalogue rewrites it (analytics reads the source from it).
 */
export const FILTER_PARAM_NAMES = [
  "view", "q", "search", "cat", "category", "subcat", "color", "brand",
  "gender", "style", "season", "ai", "max", "sort", "page",
] as const;

/** Prices the filter offers; a link may name any other whole number of dollars. */
const MOST_PRICE = 100000;
/** A page number past any catalogue; a bigger one in a link is read as page 1. */
const MOST_PAGE = 10000;
const SORTS: readonly SortOption[] = ["featured", "price-asc", "price-desc", "newest"];

/**
 * The address of a catalogue view (G2-91): every filter is in it, so a reload,
 * Back and a link sent to a friend all open the same list.
 *
 *   q        the search word
 *   cat      a whole category group (`cat=tops`), repeated for several
 *   subcat   single subcategories outside a whole group, repeated
 *   color    colour groups by name (`color=black`), repeated
 *   brand    designers, repeated
 *   gender   women | men | unisex
 *   style    styles, comma-separated (`style=minimal,street`)
 *   season   seasons, comma-separated (outfits)
 *   ai=1     AI outfits only (outfits)
 *   max      price ceiling in dollars
 *   sort     newest | price-asc | price-desc ("featured" is the default, left out)
 *   view     outfits (pieces is the default, left out)
 *   page     the page number (G2-171); page 1 is left out. A new filter or
 *            sort starts again from page 1, so it drops out then too.
 *
 * The older names links and breadcrumbs carry — `search`, `category` — are
 * still read. "Only my likes" is not in the address: a friend's likes are not
 * the sender's.
 */
export function filtersFromParams(
  params: URLSearchParams,
  colorGroups: ColorGroup[],
  categoryGroups: readonly CategoryGroup[] = DEFAULT_CATEGORY_GROUPS,
) {
  const view: View = params.get("view") === "outfits" ? "outfits" : "pieces";
  const gender = params.get("gender");

  // A group selects every subcategory under it; ?subcat= picks single ones.
  // The server expands a group by the live tree (the admin panel edits it) and
  // hands that tree to the page, which starts from the same expansion — so the
  // count a search engine or a visitor without JS sees is the one the page
  // shows after it loads (G2-125). Without a tree the built-in one stands in,
  // and the page expands the group again once the live tree answers.
  const subcategories: string[] = [];
  const categoryGroupIds = [...new Set([...params.getAll("cat"), ...params.getAll("category")].filter(Boolean))];
  for (const id of categoryGroupIds) {
    const group = categoryGroups.find((g) => g.id === id);
    if (group) subcategories.push(...group.items.map((i) => i.label));
  }
  subcategories.push(...params.getAll("subcat").filter(Boolean));

  // Colours are stored as groups; the link carries the group's name.
  const colorGroupIds: number[] = [];
  const pendingColorNames: string[] = [];
  for (const name of params.getAll("color")) {
    const match = colorGroups.find((g) => g.name.toLowerCase() === name.toLowerCase());
    if (match) colorGroupIds.push(match.id);
    else if (name) pendingColorNames.push(name);
  }

  const max = Number(params.get("max"));
  const sort = params.get("sort") as SortOption | null;
  const page = Number(params.get("page"));

  return {
    view,
    // Cut as the search field cuts (G2-173): a 300-letter link does not put
    // 300 letters in the heading.
    search: (params.get("q") ?? params.get("search") ?? "").slice(0, LONGEST_SEARCH),
    subcategories: [...new Set(subcategories)],
    categoryGroupIds,
    gender: gender === "women" || gender === "men" || gender === "unisex" ? (gender as Gender) : null,
    brands: [...new Set(params.getAll("brand").filter(Boolean))],
    seasons: seasonsFromParam(params.getAll("season").join(",") || null),
    aiOnly: params.get("ai") === "1",
    styles: stylesFromParam(params.getAll("style").join(",") || null),
    maxPrice: Number.isInteger(max) && max > 0 && max <= MOST_PRICE ? max : null,
    sort: sort && SORTS.includes(sort) ? sort : ("featured" as SortOption),
    colorGroupIds: [...new Set(colorGroupIds)],
    pendingColorNames,
    page: Number.isInteger(page) && page > 1 && page <= MOST_PAGE ? page : 1,
  };
}

/** What the catalogue shows, as `paramsFromFilters` writes it into the address. */
export interface ViewFilters {
  view: View;
  search: string;
  subcategories: string[];
  brands: string[];
  colorGroupIds: number[];
  gender: Gender | null;
  styles: StyleKeyword[];
  seasons: Season[];
  aiOnly: boolean;
  maxPrice: number | null;
  sort: SortOption;
  /** The page number; 1 when left out. */
  page?: number;
}

/**
 * The selected subcategories as whole groups and single ones left over: a
 * group whose every subcategory is picked is one choice, "Tops", not twelve.
 */
export function splitSubcategories(subcategories: readonly string[], groups: readonly CategoryGroup[]) {
  const picked = new Set(subcategories);
  const whole: CategoryGroup[] = [];
  const covered = new Set<string>();
  for (const g of groups) {
    if (g.items.length > 0 && g.items.every((i) => picked.has(i.label))) {
      whole.push(g);
      for (const i of g.items) covered.add(i.label);
    }
  }
  return { groups: whole, singles: subcategories.filter((l) => !covered.has(l)) };
}

/**
 * The address for a view of the catalogue — the inverse of `filtersFromParams`,
 * in a fixed order so one view is always one address. Only the filters the
 * view uses are written: the outfits tab has no category, colour or designer.
 */
export function paramsFromFilters(
  f: ViewFilters,
  colorGroups: readonly ColorGroup[],
  categoryGroups: readonly CategoryGroup[],
): URLSearchParams {
  const params = new URLSearchParams();
  const pieces = f.view === "pieces";
  if (!pieces) params.set("view", "outfits");
  const search = f.search.trim();
  if (search) params.set("q", search);
  if (pieces) {
    const { groups, singles } = splitSubcategories(f.subcategories, categoryGroups);
    for (const g of groups) params.append("cat", g.id);
    for (const l of singles) params.append("subcat", l);
    for (const id of f.colorGroupIds) {
      const cg = colorGroups.find((g) => g.id === id);
      if (cg) params.append("color", cg.name.toLowerCase());
    }
    for (const b of f.brands) params.append("brand", b);
  }
  if (f.gender) params.set("gender", f.gender);
  if (f.styles.length) params.set("style", f.styles.join(","));
  if (!pieces && f.seasons.length) params.set("season", f.seasons.join(","));
  if (!pieces && f.aiOnly) params.set("ai", "1");
  if (f.maxPrice !== null) params.set("max", String(f.maxPrice));
  if (f.sort !== "featured") params.set("sort", f.sort);
  if (f.page && f.page > 1) params.set("page", String(f.page));
  return params;
}

/** Cards on a page of the catalogue. */
export const PAGE_SIZE = 20;

/** The filters the pieces query is made of. */
export interface PieceFilters {
  search: string;
  brands: string[];
  subcategories: string[];
  gender: Gender | null;
  maxPrice: number | null;
  colorGroupIds: number[];
  styles: StyleKeyword[];
  sort: SortOption;
}

/** The pieces query for these filters (the visitor's likes go alongside it). */
export function piecesQuery(f: PieceFilters): CatalogueQuery {
  return {
    surface: "browse",
    search: f.search.trim() || undefined,
    brands: f.brands.length ? f.brands : undefined,
    subcategories: f.subcategories.length ? f.subcategories : undefined,
    gender: f.gender,
    maxPrice: f.maxPrice,
    colors: f.colorGroupIds.length ? f.colorGroupIds : undefined,
    styles: f.styles.length ? f.styles : undefined,
    sort: f.sort === "featured" ? undefined : f.sort,
  };
}
