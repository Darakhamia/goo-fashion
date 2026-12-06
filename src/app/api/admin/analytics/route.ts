import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/admin-auth";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  RANGES, type Range, makeWindow, countInDb, countFromRows, readAll, orValue, toReport, type KeyCount,
} from "@/lib/server/analytics-report";

// ──────────────────────────────────────────────────────────────────────────
// Numbers for /goo-studio/analytics. The database counts them (function
// goo_analytics_report, migration 037): 4 requests whatever the traffic —
// the report, stylist usage, and the names for the top products and outfits.
// Before 037 is applied the route reads the raw rows and counts in Node, as
// it used to (see src/lib/server/analytics-report.ts).
// ──────────────────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!isSupabaseConfigured || !supabase) {
    return NextResponse.json({ error: "Database not configured" }, { status: 501 });
  }
  const sb = supabase;
  // An admin switching ranges aborts the old request; its reads stop too.
  const signal = req.signal;

  const range = (new URL(req.url).searchParams.get("range") || "7d") as Range;
  if (!RANGES.includes(range)) {
    return NextResponse.json({ error: "Invalid range" }, { status: 400 });
  }
  const w = makeWindow(range, Date.now());

  let counts;
  let stylistR;
  try {
    [counts, stylistR] = await Promise.all([
      countInDb(sb, w, signal).then((c) => c ?? countFromRows(sb, w, signal)),
      // Stylist AI usage per day over the range: a row per user and day.
      readAll<{ usage_date: string; user_id: string; count: number }>((last) => {
        let query = sb.from("stylist_daily_usage")
          .select("usage_date,user_id,count")
          .gte("usage_date", w.stylistSinceDate);
        if (last) {
          query = query
            .or(`usage_date.lt.${orValue(last.usage_date)},and(usage_date.eq.${orValue(last.usage_date)},user_id.lt.${orValue(last.user_id)})`);
        }
        return query
          .order("usage_date", { ascending: false })
          .order("user_id", { ascending: false })
          .limit(1000);
      }, signal),
    ]);
  } catch (e) {
    // Zeros from a failed read would pass for "no traffic" — fail loudly instead.
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }

  const { imageUsage, ...report } = toReport(counts, w);

  // ── AI usage ──────────────────────────────────────────────────────────────
  const stylistByDay = new Map<string, number>();
  for (const r of stylistR.rows) {
    stylistByDay.set(r.usage_date, (stylistByDay.get(r.usage_date) ?? 0) + r.count);
  }
  const aiUsage = {
    stylistMessages: stylistR.error ? null : stylistR.rows.reduce((s, r) => s + r.count, 0),
    stylistError: stylistR.error,
    stylistDaily: Array.from(stylistByDay, ([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    ...imageUsage,
  };

  // ── Names for the top products / outfits ─────────────────────────────────
  const [prodNamesQ, outfitNamesQ] = await Promise.all([
    counts.topProducts.length
      ? sb.from("products").select("id,name,brand,image_url").in("id", counts.topProducts.map((p) => p.key))
      : Promise.resolve({ data: [], error: null }),
    counts.topOutfits.length
      ? sb.from("outfits").select("id,name,image_url").in("id", counts.topOutfits.map((o) => o.key))
      : Promise.resolve({ data: [], error: null }),
  ]);
  const prodMeta = new Map(
    ((prodNamesQ.data ?? []) as { id: string; name: string; brand: string; image_url: string }[]).map((p) => [p.id, p]),
  );
  const outfitMeta = new Map(
    ((outfitNamesQ.data ?? []) as { id: string; name: string; image_url: string }[]).map((o) => [o.id, o]),
  );
  const topProducts = counts.topProducts.map((p: KeyCount) => ({
    ...p,
    name: prodMeta.get(p.key)?.name ?? null,
    brand: prodMeta.get(p.key)?.brand ?? null,
    imageUrl: prodMeta.get(p.key)?.image_url ?? null,
  }));
  const topOutfits = counts.topOutfits.map((o: KeyCount) => ({
    ...o,
    name: outfitMeta.get(o.key)?.name ?? null,
    imageUrl: outfitMeta.get(o.key)?.image_url ?? null,
  }));

  return NextResponse.json({
    ...report,
    truncated: report.truncated || stylistR.truncated,
    topProducts,
    topOutfits,
    aiUsage,
  });
}
