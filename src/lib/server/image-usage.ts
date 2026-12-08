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

// ── The free first image (G2-24) ──────────────────────────────────────────────
//
// David, 2026-12-07: a newcomer's first outfit image is free, without a paid
// plan — one per account. Migration 048 keeps it in three moves: take holds it
// for one generation (one statement, so two images started together cannot
// both be free), finish marks it used once the picture is made, give back
// drops the hold when the generation failed. A hold neither finished nor given
// back — the site restarted, or the database answered after we stopped
// waiting — lapses after FREE_HOLD_MS, so the free image is not lost.
//
// Unlike the monthly count, this one fails closed: when the database cannot
// say, no free image is given. A paying user must not be blocked by our fault;
// a free one can wait, and an image that costs us money must not slip out
// uncounted.

/** How long a hold keeps the free image, as in goo_take_free_outfit_image. */
export const FREE_HOLD_MS = 10 * 60_000;

/** Hold the account's free image for one generation. True when this call holds it. */
export async function takeFreeOutfitImage(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const db = supabase;
  const call = (async (): Promise<boolean> => {
    const { data, error } = await db.rpc("goo_take_free_outfit_image", { p_user_id: userId });
    if (error) {
      console.warn(`[image-usage] free first image not given: ${error.message}. Check migration 048_free_first_outfit_image.sql.`);
      return false;
    }
    return data === true;
  })();
  // A hold that lands after the timeout is left to lapse (FREE_HOLD_MS).
  return withTimeout(call, false, "image-usage free", TAKE_TIMEOUT_MS);
}

/** The picture was made: the free image is used for good. */
export async function finishFreeOutfitImage(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { error } = await supabase.rpc("goo_finish_free_outfit_image", { p_user_id: userId });
    if (error) console.warn(`[image-usage] could not mark the free image used for ${userId}: ${error.message}`);
  } catch (e) {
    console.warn(`[image-usage] could not mark the free image used for ${userId}:`, e);
  }
}

/** The generation failed: drop the hold, the free image is there again. */
export async function returnFreeOutfitImage(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  try {
    const { error } = await supabase.rpc("goo_return_free_outfit_image", { p_user_id: userId });
    if (error) console.warn(`[image-usage] could not give the free image back to ${userId}: ${error.message}`);
  } catch (e) {
    console.warn(`[image-usage] could not give the free image back to ${userId}:`, e);
  }
}

/**
 * Is the account's free image there? Yes with no row, or with a hold that was
 * never finished and has lapsed. null when the database cannot say.
 */
export async function readFreeImageAvailable(userId: string, now = Date.now()): Promise<boolean | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from("outfit_image_free_trial")
      .select("taken_at, used_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return null;
    if (!data) return true;
    if (data.used_at) return false;
    return now - Date.parse(data.taken_at as string) > FREE_HOLD_MS;
  } catch {
    return null;
  }
}
