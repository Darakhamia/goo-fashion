import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getAllProducts, getProductsByIds, readAllProducts, invalidateCatalogue } from "@/lib/data/db";
import { toListProduct } from "@/lib/data/list-product";
import { productToDb, dbToProduct, writeProductRow, missingColumnWarning } from "@/lib/data/db";
import type { DbProduct } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server/admin-auth";
import { logAdminAction } from "@/lib/server/audit";
import { storeBackgroundColor } from "@/lib/server/bg-color";
import { toEnglish } from "@/lib/server/product-language";

/** Most a single ids= lookup will resolve, so one caller can't ask for the lot. */
const MAX_IDS = 24;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  // ids=a,b,c → just those products, in the order asked for. Used by the
  // "Recently viewed" row, the bag, and /saved, which hold ids and need them
  // back as products. Reads only those rows, not the catalogue.
  const idsParam = searchParams.get("ids");
  if (idsParam) {
    const ids = idsParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX_IDS);
    if (ids.length === 0) return NextResponse.json([]);
    // Ungrouped: a colour variant is a product in its own right and has its own
    // page, so grouping would fold away the very item that was viewed.
    const picked = await getProductsByIds(ids);
    return NextResponse.json(picked, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  }

  // raw=true → skip variant grouping. Only the admin panel asks for this, so it
  // is admin-only (an uncached read of the whole catalogue), and a failed read
  // is reported as one rather than as an empty catalogue.
  if (searchParams.get("raw") === "true") {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    const { products, error } = await readAllProducts(true);
    if (error) {
      return NextResponse.json(
        { error: `Could not load products: ${error}` },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }
    // Admin view must always be fresh.
    return NextResponse.json(products, { headers: { "Cache-Control": "no-store" } });
  }

  // No ids: one page of the catalogue as cards (lib/data/list-product), at most
  // MAX_PAGE of them. The whole list was 20 MB and anyone could ask for it; no
  // page of the site reads this any more (they use /api/products/list), only
  // scripts, which page through with `offset` until the total in
  // X-Total-Count. The whole catalogue is the admin's `raw=true` above.
  const limit = clampInt(searchParams.get("limit"), DEFAULT_PAGE, 1, MAX_PAGE);
  const offset = clampInt(searchParams.get("offset"), 0, 0, Number.MAX_SAFE_INTEGER);
  const all = await getAllProducts();
  return NextResponse.json(all.slice(offset, offset + limit).map(toListProduct), {
    headers: {
      "X-Total-Count": String(all.length),
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
    },
  });
}

/** Cards one page without ids returns unless `limit` says otherwise, and the most it may say. */
const DEFAULT_PAGE = 20;
const MAX_PAGE = 100;

/** A whole number from the address, `fallback` when missing or not a number, kept within min..max. */
function clampInt(value: string | null, fallback: number, min: number, max: number): number {
  const n = value === null || value.trim() === "" ? NaN : Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json(
      { error: "Database not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY." },
      { status: 501 }
    );
  }
  const body = await req.json();
  // The site is English: a name or description typed or pasted in Russian is
  // translated before it is stored (lib/server/product-language).
  const english = await toEnglish(
    { name: body.name, description: body.description, material: body.material, colors: body.colors },
    body.brand,
  );
  const row = productToDb(english.translated.length ? { ...body, ...english.text } : body);
  const { data, error, dropped } = await writeProductRow<DbProduct>(row, (payload) =>
    supabase!.from("products").insert(payload).select().single(),
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Measure the photo's backdrop now, while there is one product to measure, so
  // an imported piece looks right on the storefront without a maintenance run.
  // Best-effort: failure leaves the column null and the batch job picks it up.
  const created = data as DbProduct;
  const bgColor =
    created.bg_color ?? (created.image_url ? await storeBackgroundColor(created.id, created.image_url) : null);

  await logAdminAction({
    admin_id: admin.userId,
    action: "products.created",
    target_id: created.id,
    target_type: "product",
    metadata: { name: created.name, brand: created.brand },
  });

  revalidatePath("/");
  invalidateCatalogue();
  return NextResponse.json(
    {
      ...dbToProduct({ ...created, bg_color: bgColor }),
      ...(dropped.length && { warning: missingColumnWarning(dropped) }),
    },
    { status: 201 },
  );
}
