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
 * list of ids does not fit in an address, and is nobody else's to cache. The
 * body is read up to 128 KB, the lists are cut to their limits
 * (lib/catalogue/query). `v` is the catalogue version the browser holds; the
 * server answers from the one it has, and the address differs per version so
 * a cached page of another version is not served in its place.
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
/** Largest body read: 2,000 ids of ~40 characters and the query, with room. */
const MAX_BODY = 128 * 1024;

/** The body as text, or null when it is longer than MAX_BODY. Stops reading there. */
async function boundedText(req: Request): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function POST(req: Request) {
  const text = await boundedText(req).catch(() => null);
  if (text === null) {
    return NextResponse.json({ error: "Request too large" }, { status: 413, headers: { "Cache-Control": "no-store" } });
  }
  let body: { query?: unknown; liked?: unknown } | null = null;
  try {
    body = JSON.parse(text) as { query?: unknown; liked?: unknown } | null;
  } catch {
    body = null;
  }
  const params = new URLSearchParams(typeof body?.query === "string" ? body.query : "");
  const query = queryFromParams(params);
  if (Array.isArray(body?.liked)) {
    query.liked = body.liked.filter((id): id is string => typeof id === "string").slice(0, MAX_LIKED);
  }
  return answer(query, params, "no-store");
}
