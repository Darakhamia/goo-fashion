/**
 * The price a store's product page shows today (G2-74).
 *
 * Only the price, from what the store states as data: a Shopify product's own
 * JSON, else the page's JSON-LD offers, its `product:price` meta tags or
 * microdata. No AI and no full page parse — the import's extractor takes
 * 0.15–0.65 s of the server's one thread per page, which a background job
 * repeated thousands of times must not. A few regexes and JSON.parse calls
 * over one page take a few milliseconds.
 *
 * Sold-out variants and offers do not count: the price is the cheapest one a
 * shopper can buy. When every one is sold out the answer says so and the
 * stored price stays.
 *
 * Pure: no network, no database. `fetch-page.ts` brings the page.
 */
import { parsePrice } from "@/lib/server/product-fields";

export interface PagePrice {
  /** In the store's own currency, cheapest available variant. */
  price: number;
  /** The struck-through price on a sale, else 0. */
  priceOriginal: number;
  /** ISO code, as the store states it. */
  currency: string;
  /** Where it came from: "shopify-json", "json-ld", "meta", "microdata". */
  source: string;
}

export type PageRead = { price: PagePrice } | { soldOut: true } | null;

const iso = (v: unknown) => {
  const c = String(v ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(c) ? c : "";
};

const num = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v !== "string") return 0;
  const s = v.trim();
  // Plain "123.45" is the common case and needs no locale guessing.
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  return parsePrice(s) || 0;
};

// ── Shopify ──────────────────────────────────────────────────────────────────

type ShopifyVariant = {
  price?: unknown;
  compare_at_price?: unknown;
  price_currency?: unknown;
  available?: unknown;
  inventory_management?: unknown;
  inventory_policy?: unknown;
  inventory_quantity?: unknown;
};

/**
 * Whether a variant of `/products/<handle>.json` can be bought. That JSON has
 * no `available` flag; stock shows as a tracked quantity. Untracked stock, or
 * a shop that keeps selling at zero ("continue"), is available.
 */
function variantAvailable(v: ShopifyVariant): boolean {
  if (typeof v.available === "boolean") return v.available;
  if (v.inventory_management == null || v.inventory_management === "") return true;
  if (v.inventory_policy === "continue") return true;
  if (v.inventory_quantity === undefined || v.inventory_quantity === null) return true;
  return Number(v.inventory_quantity) > 0;
}

/**
 * The price from a Shopify product JSON. The variants' prices are in the
 * shop's base currency, which `/meta.json` states.
 */
export function readShopifyPrice(product: unknown, shopCurrency?: string): PageRead {
  const variants = (product as { variants?: ShopifyVariant[] } | null)?.variants;
  if (!Array.isArray(variants) || !variants.length) return null;
  const open = variants.filter(variantAvailable);
  if (!open.length) return { soldOut: true };
  let best: ShopifyVariant | null = null;
  for (const v of open) if (num(v.price) > 0 && (!best || num(v.price) < num(best.price))) best = v;
  if (!best) return null;
  // The shop's base currency from /meta.json first, as the import reads it:
  // `price_currency` names the visitor's currency (USD to a US address) while
  // the numbers stay in the base one — New Rock's "219 USD" is 219 EUR.
  const currency = iso(shopCurrency) || iso(best.price_currency);
  if (!currency) return null;
  const price = num(best.price);
  const was = Math.max(0, ...open.map((v) => num(v.compare_at_price)));
  return { price: { price, priceOriginal: was > price ? was : 0, currency, source: "shopify-json" } };
}

// ── The page ─────────────────────────────────────────────────────────────────

type Offer = { price: number; currency: string; available: boolean | null };

const SOLD = /OutOfStock|SoldOut|Discontinued/i;
const OPEN = /InStock|LimitedAvailability|PreOrder|PreSale|BackOrder|OnlineOnly|InStoreOnly/i;

function offersOf(node: unknown, out: Offer[], depth = 0): void {
  if (!node || typeof node !== "object" || depth > 8) return;
  if (Array.isArray(node)) {
    for (const n of node) offersOf(n, out, depth + 1);
    return;
  }
  const o = node as Record<string, unknown>;
  const type = String(o["@type"] ?? "");
  if (/Offer/i.test(type) || ("price" in o && "priceCurrency" in o)) {
    const price = num(o.price) || num(o.lowPrice);
    const spec = o.priceSpecification as Record<string, unknown> | undefined;
    const p = price || num(spec?.price);
    const currency = iso(o.priceCurrency) || iso(spec?.priceCurrency);
    const av = String(o.availability ?? "");
    if (p > 0 && currency) out.push({ price: p, currency, available: SOLD.test(av) ? false : OPEN.test(av) ? true : null });
  }
  for (const key of ["offers", "hasVariant", "@graph", "mainEntity", "itemOffered"]) {
    if (key in o) offersOf(o[key], out, depth + 1);
  }
}

/** Keys under which a page lists other products, not this one. */
const ELSEWHERE = new Set(["itemListElement", "isRelatedTo", "isSimilarTo", "isAccessoryOrSparePartFor", "breadcrumb"]);

/**
 * The Product nodes of one JSON-LD block, wherever they sit: at the top, in
 * `@graph`, or inside a WebPage's `mainEntity` (Tom Ford). Not those of a
 * "you may also like" list.
 */
function productNodes(node: unknown, depth = 0, out: unknown[] = []): unknown[] {
  if (!node || typeof node !== "object" || depth > 6) return out;
  if (Array.isArray(node)) {
    for (const n of node) productNodes(n, depth + 1, out);
    return out;
  }
  const o = node as Record<string, unknown>;
  if (/Product/i.test(String(o["@type"] ?? ""))) {
    out.push(o);
    return out;
  }
  for (const [k, v] of Object.entries(o)) {
    if (!ELSEWHERE.has(k) && v && typeof v === "object") productNodes(v, depth + 1, out);
  }
  return out;
}

function jsonLdOffers(html: string): Offer[] {
  const out: Offer[] = [];
  const re = /<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    let data: unknown;
    try {
      data = JSON.parse(m[1].trim());
    } catch {
      continue;
    }
    for (const product of productNodes(data)) offersOf(product, out);
  }
  return out;
}

function metaContent(html: string, names: string[]): string {
  for (const name of names) {
    const a = new RegExp(`<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${name}["'][^>]*content\\s*=\\s*["']([^"']*)["']`, "i");
    const b = new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]*(?:property|name|itemprop)\\s*=\\s*["']${name}["']`, "i");
    const m = html.match(a) ?? html.match(b);
    if (m?.[1]) return m[1];
  }
  return "";
}

/** The price a product page states as data. */
export function readHtmlPrice(html: string): PageRead {
  const offers = jsonLdOffers(html);
  if (offers.length) {
    const buyable = offers.filter((o) => o.available !== false);
    if (!buyable.length) return { soldOut: true };
    const best = buyable.reduce((a, b) => (b.price < a.price ? b : a));
    return { price: { price: best.price, priceOriginal: 0, currency: best.currency, source: "json-ld" } };
  }
  const metaPrice = num(metaContent(html, ["product:price:amount", "og:price:amount"]));
  const metaCur = iso(metaContent(html, ["product:price:currency", "og:price:currency"]));
  if (metaPrice > 0 && metaCur) {
    return { price: { price: metaPrice, priceOriginal: 0, currency: metaCur, source: "meta" } };
  }
  const microPrice = num(metaContent(html, ["price"]));
  const microCur = iso(metaContent(html, ["priceCurrency"]));
  if (microPrice > 0 && microCur) {
    return { price: { price: microPrice, priceOriginal: 0, currency: microCur, source: "microdata" } };
  }
  return null;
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

// ── The decision ─────────────────────────────────────────────────────────────

/**
 * What one check decided for one store link.
 * - same: the store asks what we show (within a cent or half a percent).
 * - update: a new price, to apply.
 * - hold: for a person to look at (`products.price_review`), not applied —
 *   the price moved by more than half from the one we show, or from the one
 *   it had at collection (or a person last set); or what we store has no
 *   price or no currency to compare with; or a person set the price by hand.
 * - other_currency: the page priced it in another currency than the one we
 *   stored. Stores show prices by the visitor's country (Cold Culture answers
 *   a US address in dollars, a European one in euros), so this says where the
 *   server stands, not that the price moved. Nothing is changed or held.
 */
export type PriceDecision =
  | { kind: "same" }
  | { kind: "update"; change: number }
  | { kind: "hold"; change: number | null; reason: HoldReason }
  | { kind: "other_currency" };

export type HoldReason = "big_change" | "drift" | "no_stored_price" | "manual_price";

/** Changes bigger than this share of the old price wait for a person. */
export const HOLD_SHARE = 0.5;

export function decidePrice(
  stored: { price: number; currency: string },
  found: { price: number; currency: string },
  history: {
    /** The price at collection, or the one a person last set: drift from it is capped too. */
    base?: number;
    /** A person set this store's price by hand: never overwritten automatically. */
    manual?: boolean;
  } = {},
): PriceDecision {
  const oldCur = iso(stored.currency);
  const newCur = iso(found.currency);
  const old = Number(stored.price) || 0;
  if (old <= 0 || !oldCur) return { kind: "hold", change: null, reason: "no_stored_price" };
  if (oldCur !== newCur) return { kind: "other_currency" };
  const diff = found.price - old;
  if (Math.abs(diff) <= Math.max(0.01, old * 0.005)) return { kind: "same" };
  const change = diff / old;
  if (Math.abs(change) > HOLD_SHARE) return { kind: "hold", change, reason: "big_change" };
  const base = Number(history.base) || 0;
  if (base > 0 && Math.abs(found.price - base) / base > HOLD_SHARE) {
    return { kind: "hold", change: (found.price - base) / base, reason: "drift" };
  }
  if (history.manual) return { kind: "hold", change, reason: "manual_price" };
  return { kind: "update", change };
}
