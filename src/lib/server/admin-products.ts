/**
 * The admin's product list, a page at a time (G2-54).
 *
 * Products used to read the whole catalogue on every open — 18 requests to the
 * database and 30 MB to the browser — and searched, filtered, sorted and
 * counted it there. Now the database does all of that and the browser gets the
 * page it shows: `readAdminProductPage`. The numbers in the header and the
 * brand filter's options come once per open from `readAdminProductFacets`;
 * "select all" and "Download cards" over a filter ask `readAdminProductIds`
 * for just the ids, only when clicked.
 *
 * Every filter here answers what the list's own filter in the browser used to
 * answer, row for row — the comments say where that took care.
 */
import { supabase, isSupabaseConfigured, type DbProduct } from "@/lib/supabase";
import { dbToProduct, selectProducts } from "@/lib/data/db";
import { STYLE_KEYWORD_LIST } from "@/lib/style-keywords";
import { NON_ENGLISH_OR_FILTER } from "@/lib/product-language";
import type { Product } from "@/lib/types";

export const ADMIN_SORT_COLUMNS = ["name", "brand", "category", "priceMin", "createdAt"] as const;
export type AdminSortColumn = (typeof ADMIN_SORT_COLUMNS)[number];

const SORT_DB_COLUMN: Record<AdminSortColumn, string> = {
  name: "name",
  brand: "brand",
  category: "category",
  priceMin: "price_min",
  createdAt: "created_at",
};

/** The list's own page size, and the most one request may take back. */
export const ADMIN_PAGE_SIZE = 50;
/** Back from a product, the list reloads the pages "Load more" had added at once. */
export const ADMIN_PAGE_MAX = 500;
/** Most products one `ids=` lookup returns (the group form, a selection's names). */
export const ADMIN_IDS_MAX = 200;

export const MISSING_KEYS = [
  "subcategory", "colorGroups", "colors", "style", "gender", "description", "sizes", "image", "english", "price",
] as const;
export type MissingKey = (typeof MISSING_KEYS)[number];

export type AdminProductFilter = {
  /** Name, brand or category value contains it, any case. */
  search: string;
  /** Category values: a group's, or the one a subcategory is stored under. */
  categories: string[];
  /**
   * Subcategory labels to leave out, for the subcategory filter: the other
   * labels stored under the same category. A piece recording none of them —
   * no subcategory, or one the tree no longer has — still answers to its
   * category, as in the catalog (`resolveSubcategory`).
   */
  notSubcategories: string[];
  brand: string;
  colorGroup: number | null;
  style: string;
  gender: string;
  missing: MissingKey | "";
  /** "New" as the list shows it: flagged, and added in the last week. */
  isNew: boolean;
};

export type AdminProductQuery = AdminProductFilter & {
  sort: AdminSortColumn;
  dir: "asc" | "desc";
  offset: number;
  limit: number;
};

const list = (values: string[]) => values.map((v) => v.trim()).filter(Boolean);

/** A filter from the list's query string. Unknown values are dropped, not trusted. */
export function parseAdminProductQuery(params: URLSearchParams): AdminProductQuery {
  const sort = params.get("sort") as AdminSortColumn;
  const missing = params.get("missing") as MissingKey;
  const colorGroup = Number(params.get("colorGroup"));
  const int = (name: string, fallback: number, max: number) => {
    const n = Math.floor(Number(params.get(name)));
    return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
  };
  return {
    search: (params.get("q") ?? "").trim(),
    categories: list(params.getAll("category")),
    notSubcategories: list(params.getAll("notSub")),
    brand: params.get("brand") ?? "",
    colorGroup: params.get("colorGroup") && Number.isInteger(colorGroup) ? colorGroup : null,
    style: params.get("style") ?? "",
    gender: params.get("gender") ?? "",
    missing: MISSING_KEYS.includes(missing) ? missing : "",
    isNew: params.get("isNew") === "1",
    sort: ADMIN_SORT_COLUMNS.includes(sort) ? sort : "createdAt",
    dir: params.get("dir") === "asc" ? "asc" : "desc",
    offset: int("offset", 0, Number.MAX_SAFE_INTEGER),
    limit: Math.max(1, int("limit", ADMIN_PAGE_SIZE, ADMIN_PAGE_MAX)),
  };
}

/**
 * A value inside a PostgREST `or=(…)` list, quoted: commas, dots, colons and
 * brackets in it are then text. The quote and the backslash themselves are
 * dropped rather than escaped — nobody searches a catalogue for them.
 */
const quote = (value: string) => `"${value.replace(/["\\]/g, "")}"`;

/** Not blank: the browser's `!value?.trim()` as a regex the database runs. */
const HAS_TEXT = quote("[^[:space:]]");

/** Whether the `colors_text` field (migration 038) is there to filter on. */
let colorsTextField = true;

/**
 * "Missing" as PostgREST `or` lists — each the browser's test from the list's
 * MISSING_FILTERS: empty, blank or absent all count as missing.
 */
function missingFilter(key: MissingKey): string {
  switch (key) {
    case "subcategory":
      return 'subcategory.is.null,subcategory.eq.""';
    case "colorGroups":
      return "color_group_ids.is.null,color_group_ids.eq.{}";
    case "colors":
      return "colors.is.null,colors.eq.{}";
    case "sizes":
      return "sizes.is.null,sizes.eq.{}";
    // A stored tag outside today's five is no style (normalizeStyleKeywords
    // drops it), so "no style" is "none of the five".
    case "style":
      return `style_keywords.is.null,style_keywords.not.ov.{${STYLE_KEYWORD_LIST.join(",")}}`;
    case "gender":
      return 'gender.is.null,gender.eq.""';
    case "description":
      return `description.is.null,description.not.match.${HAS_TEXT}`;
    case "image":
      return `image_url.is.null,image_url.not.match.${HAS_TEXT}`;
    // Colours are an array, which PostgREST cannot run a regex over; the
    // `colors_text` field (038) is them as one string. Without it the colours
    // are left out, as in the dashboard's count.
    // Not a gap either: a store price the daily check held back because it
    // moved by more than half (G2-74, migration 045).
    case "price":
      return "price_review.not.is.null";
    case "english":
      return colorsTextField
        ? `${NON_ENGLISH_OR_FILTER},colors_text.match.[А-Яа-яЁёІіЇїЄєҐґ]`
        : NON_ENGLISH_OR_FILTER;
  }
}

type ListResult = {
  data: unknown;
  error: { code?: string; message: string } | null;
  count?: number | null;
};

// The builder's own type, with a column list known only at run time, is too
// deep for the compiler; what is used of it is this.
type ListQuery = {
  or(filters: string): ListQuery;
  in(column: string, values: string[]): ListQuery;
  eq(column: string, value: unknown): ListQuery;
  gte(column: string, value: string): ListQuery;
  contains(column: string, value: unknown[]): ListQuery;
  order(column: string, options: { ascending: boolean; nullsFirst?: boolean }): ListQuery;
  range(from: number, to: number): PromiseLike<ListResult>;
};

/** `select` on products, as a ListQuery. */
const fromProducts = (columns: string) =>
  supabase!.from("products").select(columns, { count: "exact" }) as unknown as ListQuery;

function applyFilter(query: ListQuery, f: AdminProductFilter): ListQuery {
  let q = query;
  // The whole phrase in the name, the brand or the category, as the list's
  // own search in the browser matched it.
  const phrase = f.search.replace(/[*%"\\]/g, "").trim();
  if (phrase) {
    const s = quote(`*${phrase}*`);
    q = q.or(`name.ilike.${s},brand.ilike.${s},category.ilike.${s}`);
  }
  if (f.categories.length) q = q.in("category", f.categories);
  if (f.notSubcategories.length) {
    q = q.or(`subcategory.is.null,subcategory.not.in.(${f.notSubcategories.map(quote).join(",")})`);
  }
  if (f.brand) q = q.eq("brand", f.brand);
  if (f.colorGroup !== null) q = q.contains("color_group_ids", [f.colorGroup]);
  if (f.style) q = q.contains("style_keywords", [f.style]);
  if (f.gender) q = q.eq("gender", f.gender);
  if (f.isNew) q = q.eq("is_new", true).gte("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString());
  if (f.missing) q = q.or(missingFilter(f.missing));
  return q;
}

/** "colors_text does not exist": the database is a migration behind. */
const lacksColorsText = (error: { message: string } | null) => !!error && /colors_text/.test(error.message);

/**
 * Runs a read that may filter on `colors_text`, once more without it when the
 * database does not have it yet (038 not applied): the list keeps working,
 * and "Not in English" misses only a product whose colour alone is Cyrillic.
 */
async function withColorsTextFallback<R extends { error: { message: string } | null }>(
  f: AdminProductFilter,
  run: () => PromiseLike<R>,
): Promise<R> {
  const result = await run();
  if (f.missing === "english" && colorsTextField && lacksColorsText(result.error)) {
    console.warn("[admin-products] products.colors_text is missing — run migration 038. Filtering without colours.");
    colorsTextField = false;
    return run();
  }
  return result;
}

export type AdminProductPage = { rows: Product[]; total: number };

/** One page of the list, and how many rows the filter matches in all. */
export async function readAdminProductPage(
  query: AdminProductQuery,
): Promise<{ page: AdminProductPage; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) return { page: { rows: [], total: 0 }, error: null };
  const { data, error, count } = await withColorsTextFallback(query, () =>
    selectProducts((columns) =>
      applyFilter(fromProducts(columns), query)
        .order(SORT_DB_COLUMN[query.sort], { ascending: query.dir === "asc", nullsFirst: false })
        // A tie-break, so a page boundary never shows a row twice or skips one.
        .order("id", { ascending: true })
        .range(query.offset, query.offset + query.limit - 1),
    ),
  );
  if (error) return { page: { rows: [], total: 0 }, error: error.message };
  const rows = ((data ?? []) as DbProduct[]).map(dbToProduct);
  return { page: { rows, total: typeof count === "number" ? count : rows.length }, error: null };
}

/**
 * Every id the filter matches, in the list's order — for "select all" and
 * "Download cards" over a filter. Ids only: 17 000 of them are about 0.7 MB.
 */
export async function readAdminProductIds(
  query: AdminProductQuery,
): Promise<{ ids: string[]; error: string | null }> {
  if (!isSupabaseConfigured || !supabase) return { ids: [], error: null };
  const PAGE = 1000;
  const page = (from: number) =>
    withColorsTextFallback(query, () =>
      applyFilter(fromProducts("id"), query)
        .order(SORT_DB_COLUMN[query.sort], { ascending: query.dir === "asc", nullsFirst: false })
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1),
    );
  const first = await page(0);
  if (first.error) return { ids: [], error: first.error.message };
  const total = first.count ?? 0;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(total / PAGE) - 1) }, (_, i) => page((i + 1) * PAGE)),
  );
  const ids: string[] = [];
  for (const r of [first, ...rest]) {
    if (r.error) return { ids: [], error: r.error.message };
    for (const row of (r.data ?? []) as { id: string }[]) ids.push(row.id);
  }
  return { ids: [...new Set(ids)], error: null };
}

export type AdminProductFacets = {
  /** Products in the catalogue. */
  total: number;
  /** Of them added in the last 30 days. */
  recent: number;
  /** Brands that have a product, A–Z: the brand filter's options. */
  brands: string[];
};

/** The header line and the brand filter, once per open. */
export async function readAdminProductFacets(): Promise<{ facets: AdminProductFacets; error: string | null }> {
  const empty = { total: 0, recent: 0, brands: [] };
  if (!isSupabaseConfigured || !supabase) return { facets: empty, error: null };
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [total, recent, brands] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }).gte("created_at", since),
    readBrands(),
  ]);
  const error = total.error?.message ?? recent.error?.message ?? brands.error;
  if (error) return { facets: empty, error };
  return { facets: { total: total.count ?? 0, recent: recent.count ?? 0, brands: brands.brands }, error: null };
}

/**
 * Distinct brands, from `admin_product_brands()` (038): one query. A database
 * without it gets them the long way — the brand column alone, a thousand rows
 * a request — so the filter works either way.
 */
async function readBrands(): Promise<{ brands: string[]; error: string | null }> {
  const rpc = await supabase!.rpc("admin_product_brands");
  if (!rpc.error) {
    return { brands: ((rpc.data ?? []) as { brand: string }[]).map((r) => r.brand).filter(Boolean), error: null };
  }
  console.warn(`[admin-products] admin_product_brands() failed (${rpc.error.message}) — run migration 038. Reading the brand column instead.`);
  const PAGE = 1000;
  const seen = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase!.from("products").select("brand").order("id").range(from, from + PAGE - 1);
    if (error) return { brands: [], error: error.message };
    for (const r of (data ?? []) as { brand: string | null }[]) if (r.brand) seen.add(r.brand);
    if ((data ?? []).length < PAGE) break;
  }
  return { brands: [...seen].sort((a, b) => a.localeCompare(b)), error: null };
}
