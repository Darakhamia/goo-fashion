import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runPriceSync } from "@/lib/server/price-sync/run";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

/**
 * The hourly price check (G2-74, docs/wiki/price-sync.md).
 *
 * Each call checks the store pages of the products checked longest ago for
 * about four minutes and leaves the rest for the next hour, so the whole
 * catalogue is checked once a day. Changes of more than half are held for a
 * person, not applied.
 *
 * `?budget=<seconds>` (10–540) changes the time for one manual run.
 *
 * Auth: `Authorization: Bearer $CRON_SECRET`, as the billing crons.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret ?? ""}`);
  // Compared in constant time: a byte-by-byte answer would leak the secret.
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const budget = Number(new URL(req.url).searchParams.get("budget"));
  const budgetMs = Number.isFinite(budget) && budget > 0 ? Math.min(540, Math.max(10, budget)) * 1000 : undefined;

  const result = await runPriceSync({ budgetMs });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 503 });
  return NextResponse.json(result);
}
