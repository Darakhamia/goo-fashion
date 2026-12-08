import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json({ outfits: [], products: [] });
  }

  const { data, error } = await supabase
    .from("user_likes")
    .select("entity_type, entity_id")
    .eq("user_id", userId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const outfits = (data ?? []).filter((r) => r.entity_type === "outfit").map((r) => r.entity_id);
  const products = (data ?? []).filter((r) => r.entity_type === "product").map((r) => r.entity_id);

  return NextResponse.json({ outfits, products });
}

/** Most likes of each kind one merge takes, and the longest id. */
const MAX_MERGE = 500;
const MAX_ID = 200;

function cleanIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const ids = v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= MAX_ID);
  return [...new Set(ids)].slice(0, MAX_MERGE);
}

/**
 * `{ merge: { outfits, products } }` — a guest's likes from this browser, added
 * to the account right after sign-in or sign-up (G2-24). Nothing is removed.
 * Answers with the account's likes after the merge, as GET does.
 */
async function mergeLikes(userId: string, merge: { outfits?: unknown; products?: unknown }) {
  const outfits = cleanIds(merge.outfits);
  const products = cleanIds(merge.products);
  if (isSupabaseConfigured && supabase && outfits.length + products.length > 0) {
    const rows = [
      ...outfits.map((id) => ({ user_id: userId, entity_type: "outfit", entity_id: id })),
      ...products.map((id) => ({ user_id: userId, entity_type: "product", entity_id: id })),
    ];
    const { error } = await supabase.from("user_likes").upsert(rows, { onConflict: "user_id,entity_type,entity_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return GET();
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (body?.merge && typeof body.merge === "object") return mergeLikes(userId, body.merge);
  const { entityType, entityId, liked } = body ?? {};
  if (!entityType || !entityId || typeof liked !== "boolean") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json({ ok: true });
  }

  if (liked) {
    const { error } = await supabase
      .from("user_likes")
      .upsert({ user_id: userId, entity_type: entityType, entity_id: entityId }, { onConflict: "user_id,entity_type,entity_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    const { error } = await supabase
      .from("user_likes")
      .delete()
      .eq("user_id", userId)
      .eq("entity_type", entityType)
      .eq("entity_id", entityId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
