/**
 * The catalogue's filters as the URL names them, and the pieces query they
 * make (G2-56). Shared by the page (app/browse/page.tsx), which answers the
 * first screen on the server, and the client (BrowseClient), which asks
 * /api/products/list for every page after it: the two build the same query
 * from the same link, so the client finds the server's answer under its key.
 */
import type { ColorGroup, Gender } from "@/lib/types";
import type { StyleKeyword } from "@/lib/types";
import { DEFAULT_CATEGORY_GROUPS } from "@/lib/categories";
import { stylesFromParam } from "@/lib/style-keywords";
import { seasonsFromParam } from "@/lib/seasons";
import type { CatalogueQuery } from "@/lib/catalogue/query";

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
 * The filters a URL asks for — what the breadcrumbs on a product or outfit
 * page link into, and what survives browser back navigation. Colours and
 * category groups are named in the link and resolved against the lists the
 * page starts with; one not in them yet is held as pending and resolved when
 * the live list arrives (the admin panel edits both).
 */
export function filtersFromParams(params: Record<string, string>, colorGroups: ColorGroup[]) {
  const view: View = params.view === "outfits" ? "outfits" : "pieces";
  const gender = params.gender;

  // ?category= is a group id and selects every subcategory under it;
  // ?subcat= picks a single one. A breadcrumb uses whichever it means.
  let subcategories: string[] = [];
  let pendingCategoryGroup: string | null = null;
  if (params.subcat) subcategories = [params.subcat];
  else if (params.category) {
    const group = DEFAULT_CATEGORY_GROUPS.find((g) => g.id === params.category);
    if (group) subcategories = group.items.map((i) => i.label);
    else pendingCategoryGroup = params.category;
  }

  // Colours are stored as groups; the link carries the group's name.
  let colorGroupIds: number[] = [];
  let pendingColorName: string | null = null;
  if (params.color) {
    const match = colorGroups.find((g) => g.name.toLowerCase() === params.color.toLowerCase());
    if (match) colorGroupIds = [match.id];
    else pendingColorName = params.color;
  }

  return {
    view,
    search: params.search ?? "",
    subcategories,
    pendingCategoryGroup,
    gender: gender === "women" || gender === "men" || gender === "unisex" ? (gender as Gender) : null,
    brands: params.brand ? [params.brand] : [],
    seasons: seasonsFromParam(params.season ?? null),
    aiOnly: params.ai === "1",
    styles: stylesFromParam(params.style ?? null),
    colorGroupIds,
    pendingColorName,
  };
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
