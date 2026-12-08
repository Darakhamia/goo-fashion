import { NextResponse, after } from "next/server";
import { revalidatePath } from "next/cache";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { productToDb, dbToProduct, writeProductRow, missingColumnWarning, invalidateCatalogue } from "@/lib/data/db";
import type { DbProduct } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server/admin-auth";
import { logAdminAction } from "@/lib/server/audit";
import { isMissingTableLoose } from "@/lib/server/db-errors";
import { rememberRemovedProduct } from "@/lib/server/removed-products";
import { loadCategoryTree } from "@/lib/server/category-tree";
import { groupForProduct } from "@/lib/categories";
import { categoryPath } from "@/lib/landing-paths";
import { storeBackgroundColor, urlToSample } from "@/lib/server/bg-color";
import { toEnglish } from "@/lib/server/product-language";
import { manualPriceRows, type PriceSnapshot } from "@/lib/server/price-sync/journal";

const noDb = () =>
  NextResponse.json(
    { error: "Database not configured." },
    { status: 501 }
  );

/**
 * The `price_changes` rows (reason "manual") for what this save changed by
 * hand: each store price, or the product's own price when no store's moved
 * (G2-76). The daily price check never overwrites those. Without migration
 * 045 there is no journal, and the save stands quietly; any other failure is
 * said in the answer, because the check would then treat the price as its own.
 */
async function journalManualPrices(id: string, before: PriceSnapshot, after: PriceSnapshot): Promise<string | null> {
  const rows = manualPriceRows(id, before, after);
  if (!rows.length) return null;
  const { error } = await supabase!.from("price_changes").insert(rows);
  if (!error || isMissingTableLoose(error)) return null;
  console.warn("[products] price journal not written:", error.message);
  return `The price is saved, but the price journal was not written (${error.message}): the daily price check may change it.`;
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured || !supabase) return noDb();
  const { id } = await params;
  const body = await req.json();
  // As on create: texts saved in Russian or Ukrainian are stored in English.
  const english = await toEnglish(
    { name: body.name, description: body.description, material: body.material, colors: body.colors },
    body.brand,
  );
  const row = productToDb(english.translated.length ? { ...body, ...english.text } : body);

  // A replaced photo invalidates the backdrop measured off the old one, and the
  // new photo's colour cannot be measured without downloading it — which does
  // not belong in a save. It is cleared here and measured again once the save
  // has answered (below), so the admin never has to run the batch for it.
  let photoReplaced = false;
  if (row.image_url && !("bg_color" in row)) {
    const { data: before } = await supabase
      .from("products")
      .select("image_url")
      .eq("id", id)
      .limit(1);
    const previous = (before ?? [])[0] as { image_url: string | null } | undefined;
    if (previous && previous.image_url !== row.image_url) {
      (row as Record<string, unknown>).bg_color = null;
      photoReplaced = true;
    }
  }

  // The store prices as they were, to journal the ones this save changes by
  // hand (G2-74): the daily price check never overwrites those.
  // The product's own price too: set by hand with no store's changed, it is
  // journalled as well (G2-76).
  let pricesBefore: PriceSnapshot | null = null;
  if (Array.isArray((row as Record<string, unknown>).retailers) || "price_min" in row) {
    const { data: before } = await supabase.from("products").select("retailers, price_min, currency").eq("id", id).maybeSingle();
    pricesBefore = before ? (before as PriceSnapshot) : null;
  }

  // A store price the daily check held back (G2-74) is settled by the person
  // who saves the prices: their save clears it. If the store still differs by
  // more than half at the next check, it is held again.
  if ("retailers" in row || "price_min" in row) (row as Record<string, unknown>).price_review = null;

  const { data, error, dropped } = await writeProductRow<DbProduct>(row, (payload) =>
    supabase!.from("products").update(payload).eq("id", id).select().single(),
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const saved = data as DbProduct;
  if (photoReplaced) {
    after(async () => {
      if (!(await storeBackgroundColor(id, urlToSample(saved)))) return;
      // The new frame colour is drawn on the catalogue's cards too.
      invalidateCatalogue();
      try {
        revalidatePath(`/product/${id}`);
      } catch {
        /* the page refreshes on its own schedule */
      }
    });
  }
  const journalWarning = pricesBefore ? await journalManualPrices(id, pricesBefore, row as PriceSnapshot) : null;
  await logAdminAction({
    admin_id: admin.userId,
    action: "products.updated",
    target_id: id,
    target_type: "product",
    metadata: { name: saved.name, brand: saved.brand },
  });
  invalidateCatalogue();
  revalidatePath("/");
  revalidatePath(`/product/${id}`);
  // price_review is cleared, not entered: its absence is nothing the admin lost.
  const lost = dropped.filter((c) => c !== "price_review");
  const warning = [lost.length ? missingColumnWarning(lost) : "", journalWarning ?? ""].filter(Boolean).join(" ");
  return NextResponse.json({
    ...dbToProduct(saved),
    ...(warning && { warning }),
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured || !supabase) return noDb();
  const { id } = await params;
  const body = await req.json();
  // Only update crop_data; all other fields stay unchanged
  const { error } = await supabase
    .from("products")
    .update({ crop_data: body.cropData ?? null })
    .eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await logAdminAction({
    admin_id: admin.userId,
    action: "products.updated",
    target_id: id,
    target_type: "product",
    metadata: { fields: ["crop_data"] },
  });
  // The crop is drawn on the catalogue's cards.
  invalidateCatalogue();
  revalidatePath(`/product/${id}`);
  return NextResponse.json({ success: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSupabaseConfigured || !supabase) return noDb();
  const { id } = await params;

  // An outfit lists its pieces by id. Deleting a piece one of them uses would
  // leave the outfit silently a garment short with its old total price, so a
  // product that is in an outfit is refused, naming the outfits to edit first.
  const { data: usedBy, error: usedError } = await supabase
    .from("outfits")
    .select("id, name")
    // As a JSON string: supabase-js writes a JS array as a Postgres array
    // literal, which a jsonb column never contains.
    .contains("items", JSON.stringify([{ product_id: id }]));
  // An `outfits` table this database never created is "no outfits", not a failure.
  if (usedError && !isMissingTableLoose(usedError)) {
    return NextResponse.json(
      { error: `Could not check which outfits use this product: ${usedError.message}` },
      { status: 500 }
    );
  }
  const outfits = ((usedBy ?? []) as { id: string; name: string | null }[]).map((o) => ({
    id: o.id,
    name: o.name?.trim() || o.id,
  }));
  if (outfits.length) {
    return NextResponse.json(
      {
        error: `Used in ${outfits.length} outfit${outfits.length === 1 ? "" : "s"}: ${outfits.map((o) => o.name).join(", ")}. Remove it from ${outfits.length === 1 ? "that outfit" : "those outfits"} first.`,
        outfits,
      },
      { status: 409 }
    );
  }

  const { data: deleted, error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select("name, brand, category, subcategory");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const gone = ((deleted ?? []) as {
    name: string | null;
    brand: string | null;
    category: string | null;
    subcategory: string | null;
  }[])[0];
  if (gone) {
    // Its address now leads to the brand or category page instead of 404
    // (G2-72, src/lib/server/removed-products.ts).
    await rememberRemovedProduct({
      id,
      name: gone.name,
      brand: gone.brand,
      category: gone.category,
      subcategory: gone.subcategory,
      categoryPath: await categoryPathFor(gone.category, gone.subcategory),
    });
    await logAdminAction({
      admin_id: admin.userId,
      action: "products.deleted",
      target_id: id,
      target_type: "product",
      metadata: { name: gone.name, brand: gone.brand },
    });
  }
  invalidateCatalogue();
  revalidatePath("/");
  revalidatePath(`/product/${id}`);
  return NextResponse.json({ success: true });
}

/**
 * The category page a deleted product was listed on — its group's, which has
 * products far longer than one subcategory's. `null` when the tree does not
 * place it.
 */
async function categoryPathFor(category: string | null, subcategory: string | null): Promise<string | null> {
  if (!category) return null;
  try {
    const { groups } = await loadCategoryTree();
    const group = groupForProduct(category, subcategory ?? undefined, groups);
    return group ? categoryPath(group.id) : null;
  } catch {
    return null;
  }
}
