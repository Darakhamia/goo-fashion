import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { coercePlan, IMAGE_MONTHLY_LIMITS, STYLIST_DAILY_LIMITS, type PlanId } from "@/lib/plans";
import { imagesResetAt, readFreeImageAvailable, readOutfitImagesUsed } from "@/lib/server/image-usage";

/**
 * What the signed-in user has left this period (G2-25): stylist messages
 * today and outfit images this month. Read by the limits card on /plans.
 *
 * `used: null` — the database could not say; the card shows the limit only.
 * `freeImage` — on Free, whether the free first outfit image (G2-24) is still
 * there: true / false, null when the database cannot say. Absent on paid plans.
 * `limit: null` — no limit (Premium stylist messages).
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in to see your limits." }, { status: 401 });

  let plan: PlanId = "free";
  try {
    const user = await currentUser();
    plan = coercePlan((user?.publicMetadata as { plan?: unknown } | null)?.plan);
  } catch {
    /* default to free */
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();

  const [messagesUsed, imagesUsed, freeImage] = await Promise.all([
    readStylistUsedToday(userId, today),
    IMAGE_MONTHLY_LIMITS[plan] > 0 ? readOutfitImagesUsed(userId) : Promise.resolve(0),
    IMAGE_MONTHLY_LIMITS[plan] > 0 ? Promise.resolve(undefined) : readFreeImageAvailable(userId),
  ]);

  return NextResponse.json(
    {
      plan,
      messages: { limit: STYLIST_DAILY_LIMITS[plan], used: messagesUsed, resetsAt: tomorrow },
      images: { limit: IMAGE_MONTHLY_LIMITS[plan], used: imagesUsed, resetsAt: imagesResetAt(now) },
      ...(freeImage !== undefined && { freeImage: { available: freeImage } }),
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

async function readStylistUsedToday(userId: string, today: string): Promise<number | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from("stylist_daily_usage")
      .select("count")
      .eq("user_id", userId)
      .eq("usage_date", today)
      .maybeSingle();
    if (error) return null;
    return (data?.count as number | undefined) ?? 0;
  } catch {
    return null;
  }
}
