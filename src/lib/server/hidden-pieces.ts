/**
 * The listed pieces the storefront hides, counted the way the category pages
 * count (G2-125).
 *
 * The category and brand pages count from `goo_landing_facets` (migration
 * 042): every listed piece — one per colour group. The catalogue their "See
 * all" link opens counts only the pieces it shows: a piece without a photo,
 * or whose only photo a shop has since deleted (G2-85, lib/data/photo-check),
 * is a white tile and is left out. `/c/tops` said 3,579 pieces and its
 * catalogue 3,575; `/c/tops/t-shirts` listed 924 cards under "926 pieces".
 *
 * The database cannot tell a deleted photo — that is known only to the
 * running server — so the pieces that might be hidden are read here: those
 * with no cover photo, or a cover found gone. Usually a handful; one small
 * request, two when one of them is in a colour group.
 */
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hasPhoto } from "@/lib/data/db";
import { gonePhotoUrls, photoChecksReady } from "@/lib/data/photo-check";

/** A hidden listed piece, as a facet counts it: [brand, category, subcategory]; and its id, for lists (G2-176). */
export type HiddenPiece = { id: string; brand: string; category: string; sub: string | null };

type Row = {
  id: string;
  brand: string;
  category: string;
  subcategory: string | null;
  image_url: string | null;
  images: string[] | null;
  color_images: Record<string, string[]> | null;
  variant_group_id: string | null;
  is_group_primary: boolean | null;
  created_at: string | null;
};

const COLUMNS = "id, brand, category, subcategory, image_url, images, color_images, variant_group_id, is_group_primary, created_at";

const visible = (r: Row) =>
  hasPhoto({ imageUrl: r.image_url ?? "", images: r.images ?? [], colorImages: r.color_images ?? undefined });

/** A value inside a PostgREST `in.(…)` list. */
const quoted = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * The listed pieces that `goo_landing_facets` counts and the catalogue does
 * not show. Empty when it cannot tell: the counts are then as before.
 *
 * A colour group is one listed piece, its primary (else the newest). The
 * catalogue drops the members without a photo first and shows whichever is
 * left, so a group is hidden only when none of its members has a photo.
 */
export async function hiddenListedPieces(): Promise<HiddenPiece[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  await photoChecksReady();
  const gone = gonePhotoUrls();
  const filters = ["image_url.is.null", 'image_url.eq.""'];
  if (gone.length) filters.push(`image_url.in.(${gone.map(quoted).join(",")})`);

  try {
    const { data, error } = await supabase.from("products").select(COLUMNS).or(filters.join(","));
    if (error) throw new Error(error.message);
    const candidates = ((data ?? []) as Row[]).filter((r) => !visible(r));
    if (!candidates.length) return [];

    const groupIds = [...new Set(candidates.map((r) => r.variant_group_id).filter((id): id is string => !!id))];
    const members = new Map<string, Row[]>();
    if (groupIds.length) {
      const res = await supabase.from("products").select(COLUMNS).in("variant_group_id", groupIds);
      if (res.error) throw new Error(res.error.message);
      for (const r of (res.data ?? []) as Row[]) {
        const list = members.get(r.variant_group_id!) ?? [];
        list.push(r);
        members.set(r.variant_group_id!, list);
      }
    }

    const hidden: HiddenPiece[] = [];
    for (const r of candidates) {
      if (r.variant_group_id) {
        const group = members.get(r.variant_group_id) ?? [r];
        // goo_listed_products: the primary, else the newest.
        const listed = [...group].sort(
          (a, b) =>
            Number(b.is_group_primary === true) - Number(a.is_group_primary === true) ||
            (b.created_at ?? "").localeCompare(a.created_at ?? ""),
        )[0];
        if (listed.id !== r.id || group.some(visible)) continue;
      }
      hidden.push({ id: r.id, brand: r.brand, category: r.category, sub: r.subcategory });
    }
    return hidden;
  } catch (e) {
    console.warn("[hidden-pieces] read failed, counting every listed piece:", e instanceof Error ? e.message : e);
    return [];
  }
}
