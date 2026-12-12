import { NextResponse } from "next/server";
import { storefrontRates } from "@/lib/server/fx";

/**
 * The rates the currency switcher offers.
 *
 * The table itself is fetched and cached by `@/lib/server/fx`, which the
 * importer uses to state prices in dollars — the same numbers, from one place,
 * so a product's stored price and the price a shopper sees converted cannot
 * disagree. `storefrontRates` narrows it to the currencies a store can price
 * in (G2-128) — A$ has to be converted even though nobody can pick it in the
 * switcher; the root layout renders every page with that same table, and the
 * page's title and markup convert with it too (G2-107).
 */
export async function GET() {
  const { rates, live } = await storefrontRates();

  // A fallback table is cached briefly, so the switcher picks live numbers up
  // soon after the provider comes back rather than an hour later.
  return NextResponse.json(rates, {
    headers: {
      "Cache-Control": live
        ? "public, s-maxage=3600, stale-while-revalidate=600"
        : "public, s-maxage=300",
    },
  });
}
