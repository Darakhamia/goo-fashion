import { NextResponse } from "next/server";
import { queryFromParams, type CatalogueQuery } from "@/lib/catalogue/query";
import { cataloguePage } from "@/lib/server/catalogue-page";

/**
 * A page of the storefront catalogue (G2-56): /browse, the builder and the
 * stylist drawer send their filters and get back the cards of one page, the
 * count and, with `facets=1`, the brands for the brand filter. The query's
 * parameters are lib/catalogue/query's `queryParams`; `offset` and `limit`
 * pick the page (at most 200 cards).
 *
 * GET is the public, cacheable form. POST takes the same parameters as a JSON
 * body `{ query: "<params>", liked: [...] }`, for a visitor's likes: a long
 * list of ids does not fit in an address, and is nobody else's to cache.
 */

function pageOptions(params: URLSearchParams) {
  return {
    offset: Number(params.get("offset")) || 0,
    limit: params.has("limit") ? Number(params.get("limit")) || 0 : 20,
    facets: params.get("facets") === "1",
  };
}

async function answer(query: CatalogueQuery, params: URLSearchParams, cacheControl: string) {
  const { page, error } = await cataloguePage(query, pageOptions(params));
  if (!page) {
    return NextResponse.json(
      { error: `Could not load products: ${error}` },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(page, { headers: { "Cache-Control": cacheControl } });
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  // As the whole catalogue was: the CDN keeps a page five minutes, the browser
  // a minute, so going back and forth between pages costs nothing.
  return answer(queryFromParams(params), params, "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
}

/** Most liked ids one request filters by. */
const MAX_LIKED = 2000;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { query?: unknown; liked?: unknown } | null;
  const params = new URLSearchParams(typeof body?.query === "string" ? body.query : "");
  const query = queryFromParams(params);
  if (Array.isArray(body?.liked)) {
    query.liked = body.liked.filter((id): id is string => typeof id === "string").slice(0, MAX_LIKED);
  }
  return answer(query, params, "no-store");
}
