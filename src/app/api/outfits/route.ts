import { NextResponse } from "next/server";
import { getOutfitsByIds, readAllOutfits } from "@/lib/data/db";
import { requireAdmin } from "@/lib/server/admin-auth";
import { toListOutfit } from "@/lib/data/list-product";

// Outfits are made in the builder and submitted from My looks, or put
// together by the AI in the studio; either way they go through the moderation
// queue (api/looks/submit, api/looks/approve).
// The studio's own "New outfit" form, and the POST here that it called, went
// with the CEO's decision of 2026-10-27: one way to build a look, not two.

/** Most a single ids= lookup will resolve, so one caller can't ask for the lot. */
const MAX_IDS = 24;

export async function GET(req: Request) {
  // ids=a,b,c → just those outfits, in the order asked for. Used by the
  // "Recently viewed" row, which holds ids and needs them back as outfits.
  const idsParam = new URL(req.url).searchParams.get("ids");
  if (idsParam) {
    const ids = idsParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX_IDS);
    if (ids.length === 0) return NextResponse.json([]);
    return NextResponse.json(await getOutfitsByIds(ids));
  }

  // ?full=1 is the studio's Outfits table, which edits looks and needs every
  // piece whole: admins only, never cached. Everyone else — /browse, My likes,
  // the studio's look picker — gets outfit cards (lib/data/list-product,
  // G2-142): 396 KB of whole looks became a fraction of that, and the list is
  // cached like the other public data.
  const full = new URL(req.url).searchParams.get("full") === "1";
  if (full && !(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // A failed read is an error rather than an empty list or demo looks the
  // admin table would show as real. The shop's pages that fetch it keep their
  // own empty state on a non-array. The database's own message is for admins
  // only; the shop gets a plain one.
  const { outfits, error } = await readAllOutfits();
  if (error) {
    console.error("[api/outfits] list:", error);
    const admin = full || (await requireAdmin());
    return NextResponse.json(
      { error: admin ? `Could not load outfits: ${error}` : "Could not load outfits." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (full) return NextResponse.json(outfits, { headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json(outfits.map(toListOutfit), {
    headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" },
  });
}
