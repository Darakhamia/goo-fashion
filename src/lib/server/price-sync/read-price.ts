/**
 * The price a store's product page shows today (G2-74).
 *
 * Read the same way an import reads it — `extractProduct`, the Shopify JSON
 * merged over it, `normalizeExtract` — so a check never disagrees with the
 * import only because it read the page differently. No AI: a page the rules
 * cannot price is reported as such and its stored price stays.
 *
 * Pure: no network, no database. `fetch-page.ts` brings the page.
 */
import { extractProduct } from "@/lib/server/parser/extract";
import { mergeShopifyIntoRaw, isShopifyProduct } from "@/lib/server/parser/shopify";
import { normalizeExtract } from "@/lib/server/parser/normalize";
import { matchSiteConfig, DEFAULT_SITE_CONFIGS } from "@/lib/server/parser/configs";
import type { ParserSiteConfig, RawExtract } from "@/lib/server/parser/types";

export interface PagePrice {
  /** In the store's own currency. */
  price: number;
  /** The struck-through price on a sale, else 0. */
  priceOriginal: number;
  /** ISO code; never guessed from nothing (see normalizeExtract). */
  currency: string;
  /** Where it came from: "shopify-json", "json-ld", … */
  source: string;
}

export interface ShopifyEvidence {
  product: unknown;
  /** The store's base currency from `/meta.json`; without it the JSON's numbers mean nothing. */
  currency?: string;
}

/**
 * The page's price, or null when it states none. `html` may be "" when only
 * the Shopify JSON was fetched.
 */
export function readPagePrice(
  html: string,
  url: string,
  shopify?: ShopifyEvidence,
  configs: ParserSiteConfig[] = DEFAULT_SITE_CONFIGS,
): PagePrice | null {
  const config = matchSiteConfig(url, configs);
  let raw: RawExtract = html
    ? extractProduct(html, config, url, shopify ? { shopify } : undefined)
    : { images: [], sizes: [], strategies: [] };
  if (shopify && isShopifyProduct(shopify.product)) {
    raw = mergeShopifyIntoRaw(raw, shopify.product, url, shopify.currency);
  }
  const parsed = normalizeExtract(raw, url, config);
  if (!parsed.price || parsed.price <= 0 || !parsed.currency) return null;
  const strategies = raw.strategies ?? [];
  return {
    price: parsed.price,
    priceOriginal: parsed.priceOriginal > parsed.price ? parsed.priceOriginal : 0,
    currency: parsed.currency,
    source: strategies.includes("shopify-json") ? "shopify-json" : (strategies[0] ?? "page"),
  };
}

/** A shop URL's Shopify product JSON address, or null when it is no `/products/` page. */
export function shopifyJsonUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/\/products\/[^/]+\/?$/.test(u.pathname)) return null;
    return `${u.origin}${u.pathname.replace(/\/$/, "")}.json`;
  } catch {
    return null;
  }
}

/**
 * What one check decided for one store link.
 * - same: the store asks what we show (within a cent or half a percent).
 * - update: a new price, to apply.
 * - hold: changed by more than half — kept for a person to look at
 *   (`products.price_review`), not applied.
 * - other_currency: the page priced it in another currency than the one we
 *   stored. Stores show prices by the visitor's country (Cold Culture answers
 *   a US address in dollars, a European one in euros), so this says where the
 *   server stands, not that the price moved. Nothing is changed or held.
 */
export type PriceDecision =
  | { kind: "same" }
  | { kind: "update"; change: number }
  | { kind: "hold"; change: number }
  | { kind: "other_currency" };

/** Changes bigger than this share of the old price wait for a person. */
export const HOLD_SHARE = 0.5;

export function decidePrice(
  stored: { price: number; currency: string },
  found: { price: number; currency: string },
): PriceDecision {
  const oldCur = (stored.currency || "").trim().toUpperCase();
  const newCur = found.currency.trim().toUpperCase();
  if (oldCur && oldCur !== newCur) return { kind: "other_currency" };
  const old = Number(stored.price) || 0;
  if (old <= 0) return { kind: "update", change: 1 };
  const diff = found.price - old;
  if (Math.abs(diff) <= Math.max(0.01, old * 0.005)) return { kind: "same" };
  const change = diff / old;
  if (Math.abs(change) > HOLD_SHARE) return { kind: "hold", change };
  return { kind: "update", change };
}
