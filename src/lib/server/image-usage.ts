/**
 * Outfit images per month (G2-25).
 *
 * Every paid plan has a monthly number of outfit images (IMAGE_MONTHLY_LIMITS
 * in src/lib/plans.ts). The database counts them: goo_take_outfit_image counts
 * one only while the user is under the limit, in one statement, so two images
 * started together cannot both pass; goo_return_outfit_image gives one back
 * when the generation failed. Both are in migration 046.
 *
 * If the database cannot count (no Supabase, migration not applied, an
 * error, no answer in TAKE_TIMEOUT_MS), the image goes through uncounted and a
 * warning is logged: a paying user is not blocked by our fault.
 */

import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { withTimeout } from "@/lib/server/with-timeout";
import { IMAGE_MONTHLY_LIMITS, PLAN_ORDER, type PlanId } from "@/lib/plans";

/** How long a generation waits for the count before going on uncounted. */
const TAKE_TIMEOUT_MS = 2500;

export type ImageTake =
  /** Counted in `month` (YYYY-MM-01, UTC); `used` includes this image. */
  | { ok: true; counted: true; used: number; limit: number; month: string }
  /** Not counted (the database could not), let through. */
  | { ok: true; counted: false; limit: number }
  /** The month's limit is reached. */
  | { ok: false; limit: number };

let warned = false;
function warnOnce(message: string) {
  if (warned) return;
  warned = true;
  console.warn(`[image-usage] ${message} — outfit images are not counted. Check migration 046_outfit_image_usage.sql.`);
}

export async function takeOutfitImage(userId: string, plan: PlanId): Promise<ImageTake> {
  const limit = IMAGE_MONTHLY_LIMITS[plan];
  if (limit <= 0) return { ok: false, limit };
  if (!isSupabaseConfigured || !supabase) return { ok: true, counted: false, limit };
  const db = supabase;
  const uncounted: ImageTake = { ok: true, counted: false, limit };
  const call = (async (): Promise<ImageTake> => {
    const { data, error } = await db.rpc("goo_take_outfit_image", { p_user_id: userId, p_limit: limit });
    if (error) {
      warnOnce(error.message);
      return uncounted;
    }
    const row = (Array.isArray(data) ? data[0] : data) as { images_used: number | null; counted_month: string } | undefined;
    if (!row?.counted_month) {
      warnOnce("goo_take_outfit_image returned no row");
      return uncounted;
    }
    if (row.images_used === null || row.images_used === undefined) return { ok: false, limit };
    return { ok: true, counted: true, used: Number(row.images_used), limit, month: row.counted_month };
  })();
  // A slow database must not hold the generation: on timeout it goes on
  // uncounted, like on an error. A late count is then left as it lands.
  return withTimeout(call, uncounted, "image-usage", TAKE_TIMEOUT_MS);
}

/** Give back an image counted for a generation that failed, to the month it was counted in. */
export async function returnOutfitImage(userId: string, month: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { error } = await supabase.rpc("goo_return_outfit_image", { p_user_id: userId, p_month: month });
    if (error) console.warn(`[image-usage] could not give an image back to ${userId}: ${error.message}`);
  } catch (e) {
    console.warn(`[image-usage] could not give an image back to ${userId}:`, e);
  }
}

/** First day of the current month, UTC, as YYYY-MM-DD. */
export function currentUsageMonth(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

/** When this month's images come back: the 1st of next month, 00:00 UTC. */
export function imagesResetAt(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
}

/** Images used this month; null when the database cannot say. */
export async function readOutfitImagesUsed(userId: string): Promise<number | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from("outfit_image_monthly_usage")
      .select("count")
      .eq("user_id", userId)
      .eq("usage_month", currentUsageMonth())
      .maybeSingle();
    if (error) return null;
    return (data?.count as number | undefined) ?? 0;
  } catch {
    return null;
  }
}

/** The next plan up with more images, for the "limit reached" prompt. */
export function nextImagePlan(plan: PlanId): PlanId | null {
  const i = PLAN_ORDER.indexOf(plan);
  for (const id of PLAN_ORDER.slice(i + 1)) {
    if (IMAGE_MONTHLY_LIMITS[id] > IMAGE_MONTHLY_LIMITS[plan]) return id;
  }
  return null;
}
