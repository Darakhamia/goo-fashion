import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/admin-auth";
import { getProductsByIds } from "@/lib/data/db";
import {
  ADMIN_IDS_MAX,
  parseAdminProductQuery,
  readAdminProductFacets,
  readAdminProductIds,
  readAdminProductPage,
} from "@/lib/server/admin-products";

/**
 * GET /api/admin/products — the studio's product list, a page at a time
 * (G2-54). The database searches, filters, sorts and counts; see
 * lib/server/admin-products for the filters.
 *
 * - default — `{ rows, total }`: one page (`offset`, `limit`, at most 500) and
 *   how many products the filter matches;
 * - `facets=1` — `{ total, recent, brands }`: the header line and the brand
 *   filter's options, once per open;
 * - `only=ids` — `{ ids }`: every id the filter matches, for "select all" and
 *   "Download cards";
 * - `ids=a,b` — `{ rows }`: those products (at most 200), for a selection
 *   made on pages no longer on screen, and for Settings' chosen tiles.
 *
 * Filters: `q`, `category` (repeated), `notSub` (repeated), `brand`,
 * `colorGroup`, `style`, `gender`, `missing`, `isNew=1`; `sort`, `dir`.
 * Always fresh: it is where a save is checked.
 */
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  const params = new URL(req.url).searchParams;
  const fail = (error: string) =>
    NextResponse.json({ error: `Could not load products: ${error}` }, { status: 500, headers: NO_STORE });

  const idsParam = params.get("ids");
  if (idsParam !== null) {
    const ids = [...new Set(idsParam.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, ADMIN_IDS_MAX);
    return NextResponse.json({ rows: ids.length ? await getProductsByIds(ids) : [] }, { headers: NO_STORE });
  }

  if (params.get("facets") === "1") {
    const { facets, error } = await readAdminProductFacets();
    return error ? fail(error) : NextResponse.json(facets, { headers: NO_STORE });
  }

  const query = parseAdminProductQuery(params);
  if (params.get("only") === "ids") {
    const { ids, error } = await readAdminProductIds(query);
    return error ? fail(error) : NextResponse.json({ ids }, { headers: NO_STORE });
  }

  const { page, error } = await readAdminProductPage(query);
  return error ? fail(error) : NextResponse.json(page, { headers: NO_STORE });
}
