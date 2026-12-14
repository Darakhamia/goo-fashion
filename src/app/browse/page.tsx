import type { Metadata } from "next";
import BrowseClient from "./BrowseClient";
import { getAllColorGroups, readAllOutfits, readStorefrontCatalogue } from "@/lib/data/db";
import { toListOutfit } from "@/lib/data/list-product";
import { withTimeout } from "@/lib/server/with-timeout";
import { cataloguePage } from "@/lib/server/catalogue-page";
import { pageMetadata } from "@/lib/seo";
import type { ColorGroup } from "@/lib/types";
import type { CategoryGroup } from "@/lib/categories";
import { loadCategoryTree } from "@/lib/server/category-tree";
import { DEFAULT_COLOR_GROUPS, PAGE_SIZE, filtersFromParams, piecesQuery } from "./query";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The query string as the browser has it: a list filter repeats its parameter (G2-91). */
function toParams(query: Record<string, string | string[] | undefined>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    for (const v of Array.isArray(value) ? value : [value]) if (typeof v === "string") params.append(key, v);
  }
  return params;
}

const TITLE = "Browse Clothing, Shoes & Outfits";
const DESCRIPTION =
  "Clothing, shoes and accessories from leading brands in one catalog, plus ready-made outfits. Compare prices across stores and buy from the original retailer.";

/**
 * Which address stands for a view of the catalogue, and whether it is indexed.
 *
 * - No parameter (or `view=pieces`, the same page): /browse itself.
 * - The outfits tab alone: its own address, a page of its own.
 * - Anything else — a filter, a search, a colour, any combination, a tracking
 *   tag: kept out of the index, its links still followed.
 *
 * A filter that an indexed landing page covers (`?subcat=Hoodies` and
 * /c/tops/hoodies) used to name that page as its canonical instead. A
 * canonical is a hint, and Google did not take it: the filtered addresses
 * were indexed as copies of the catalogue and shown in results under the
 * catalogue's own title (search report of December 2026, G2-47). `noindex` is
 * a rule. The landing pages are reached through their own links and the sitemap.
 */
function indexingFor(params: URLSearchParams): { path: string; noindex?: boolean } {
  const view = params.get("view");
  const facets = [...params.keys()].filter((k) => !(k === "view" && view === "pieces"));
  if (facets.length === 0) return { path: "/browse" };
  if (facets.length === 1 && view === "outfits") return { path: "/browse?view=outfits" };
  return { path: view === "outfits" ? "/browse?view=outfits" : "/browse", noindex: true };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = toParams(await searchParams);
  const { path, noindex } = indexingFor(params);
  if (params.get("view") === "outfits") {
    return pageMetadata({
      title: "Outfit Ideas",
      description: "Ready-made outfits put together from pieces across stores, by our stylists and the AI stylist. See the total price and shop each piece.",
      path,
      noindex,
    });
  }
  return pageMetadata({ title: TITLE, description: DESCRIPTION, path, noindex });
}

/** Two pages of cards: what the first screen shows, and the next one's start. */
const FIRST_SCREEN = 2 * PAGE_SIZE;

/**
 * The first screen of pieces for the link's filters, written into the page.
 *
 * Every prop here is serialised into the HTML and parsed before the page can
 * be used. The page used to carry the whole catalogue on a filtered link (22 MB
 * of HTML at 17,000 pieces) and the client then downloaded it again from
 * /api/products. Now the server answers the same query the client will ask
 * (app/browse/query.ts) for its first two pages, the count and the brands, and
 * the client fetches each further page from /api/products/list (G2-56).
 */
async function firstScreen(
  params: URLSearchParams,
  colorGroups: ColorGroup[] | undefined,
  categoryGroups: CategoryGroup[] | undefined,
) {
  const f = filtersFromParams(params, colorGroups ?? DEFAULT_COLOR_GROUPS, categoryGroups);
  const query = piecesQuery({
    search: f.search, brands: f.brands, subcategories: f.subcategories, gender: f.gender,
    maxPrice: f.maxPrice, colorGroupIds: f.colorGroupIds, styles: f.styles, sort: f.sort,
  });
  // A link to a later page (`?page=3`, G2-171) starts there: its two pages.
  const offset = (f.page - 1) * PAGE_SIZE;
  const { page } = await cataloguePage(query, { offset, limit: FIRST_SCREEN, facets: true });
  return page ? { query, page, offset } : undefined;
}

/**
 * The catalogue, rendered on the server. It used to be a client page that
 * fetched /api/products after load — and /api/ is closed in robots.txt, so to a
 * search engine /browse was a header, a footer and the word "Browse", with no
 * link to a single product.
 *
 * The page reads the query string, so it renders per request: the first
 * screen of the link's view comes from the server's cached catalogue, and the
 * client asks for every page after it.
 */
export default async function BrowsePage({ searchParams }: Props) {
  const params = toParams(await searchParams);

  // A failed or slow read leaves that list out, and the client fetches it as
  // it always did — showing its own error state if that fails too. The
  // catalogue read starts alongside: the first screen waits for the colour
  // groups only to read a ?color= link, and for the category tree to expand a
  // ?cat= link as the page will (G2-125).
  //
  // The outfits are written into the page only on the outfits tab. On the
  // pieces tab the client fetches them from /api/outfits once the page is
  // idle, or when the tab is opened: they were 383 KB of a 542 KB page there,
  // even with no piece found (G2-142).
  void readStorefrontCatalogue();
  const outfitsTab = params.get("view") === "outfits";
  const [outfits, colorGroups, categoryGroups] = await Promise.all([
    outfitsTab
      ? withTimeout(readAllOutfits(), { outfits: [], error: "timed out" }, "browse outfits")
      : { outfits: [], error: "not on this tab" },
    withTimeout<ColorGroup[] | undefined>(getAllColorGroups(), undefined, "browse colour groups"),
    withTimeout<CategoryGroup[] | undefined>(
      loadCategoryTree().then((t) => t.groups),
      undefined,
      "browse category tree",
    ),
  ]);
  const pieces = await withTimeout(firstScreen(params, colorGroups, categoryGroups), undefined, "browse products");

  return (
    <BrowseClient
      initial={{
        pieces,
        outfits: outfits.error ? undefined : outfits.outfits.map(toListOutfit),
        colorGroups,
        categoryGroups,
        search: params.toString(),
      }}
    />
  );
}
