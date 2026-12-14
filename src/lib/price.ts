/**
 * The price a shopper is shown for one piece, and how a price range is written.
 *
 * Every page that prints what one piece costs — the catalogue card, the pieces
 * of an outfit, the bag and the product page — asks `itemPrice`. Before
 * G2-82 the card printed `price_min`, which import had already turned into
 * dollars at that day's rate, while the product page printed the store's own
 * price (€49) converted at today's rate. The same tee read $55 on the card and
 * $53 on its page. The store's own price is the true one — it is what the shop
 * will charge — so that is the one every page now starts from, and the display
 * converts it once, the same way everywhere.
 *
 * Kept free of React and of the network: the server hands in its rate table,
 * the browser its currency context, and the test calls it directly.
 */

// Types only: CI runs this file in plain Node (`npm run price:check`), which
// cannot resolve the "@/" alias for a value import.
import type { Locale } from "@/lib/i18n/locale";

const UK_STORES: Record<string, string> = { one: "магазин", few: "магазини", many: "магазинів", other: "магазину" };

export interface Offer {
  amount: number;
  /** ISO code the amount is in. */
  currency: string;
}

export interface PricedItem {
  priceMin: number;
  currency?: string;
  retailers?: { price: number; currency?: string }[];
}

/**
 * Puts an amount on the dollar scale so offers in different currencies can be
 * compared. Returns null for a currency it has no rate for.
 */
export type ToUsd = (amount: number, currency: string) => number | null;

function code(currency: string | undefined): string {
  return (currency || "USD").trim().toUpperCase() || "USD";
}

/**
 * The least a real price can be, in dollars (G2-98). Nothing in the catalogue
 * sells for less: the cheapest real pieces are keychains at about $12. What
 * sits below it is a broken import — Goat's "€1.407" is €1,407 read with the
 * dot as a decimal point, and a store with no price comes in as 0. Such a
 * figure is never shown, never quoted to Google and never wins "From".
 */
export const MIN_REAL_PRICE_USD = 5;

/** Currencies worth about a dollar or more: without a rate, 5 of them is still under $5. */
const STRONG = new Set(["USD", "EUR", "GBP", "CHF", "CAD", "AUD", "NZD", "SGD"]);

/** What a page says where a piece has no real price: the store will tell. */
export const NO_PRICE_TEXT = "Price on the store's site";

/**
 * Whether an amount is a price the shopper can be shown (see
 * `MIN_REAL_PRICE_USD`). With `toUsd` it is judged in dollars, and a
 * currency `toUsd` has no rate for is not a price (G2-128); without one, a
 * currency worth about a dollar is judged as is, any other only has to be
 * above zero.
 */
export function isRealPrice(amount: number, currency?: string, toUsd?: ToUsd): boolean {
  if (!Number.isFinite(amount) || amount <= 0) return false;
  const c = code(currency);
  const usd = c === "USD" ? amount : toUsd?.(amount, c);
  if (usd != null && Number.isFinite(usd)) return usd >= MIN_REAL_PRICE_USD;
  // A rate table that does not know the currency cannot put the price in
  // dollars, so it is no price to show or to add up (G2-128): the piece reads
  // "Price on the store's site" on the card, in the outfit, the bag and the
  // builder alike, rather than "$35" for A$35 or a silent gap in a total.
  if (toUsd) return false;
  return STRONG.has(c) ? amount >= MIN_REAL_PRICE_USD : true;
}

/** Whether an offer from this file has a price to print; `amount` 0 means none. */
export function hasPrice(offer: Offer): boolean {
  return offer.amount > 0;
}

/** The fallback itself, or no price (amount 0) when it is not a real one. */
function realOrNone(fallback: Offer, toUsd?: ToUsd): Offer {
  return isRealPrice(fallback.amount, fallback.currency, toUsd) ? fallback : { amount: 0, currency: fallback.currency };
}

/**
 * The cheapest of a list of offers, in the currency that store charges.
 * `fallback` is what to show when no offer has a real price
 * (`isRealPrice`); when the fallback is not one either, the answer has
 * amount 0 — no price (`hasPrice`).
 *
 * Offers in one currency need no rates, and that is nearly every product. Mixed
 * currencies are compared in dollars; an offer whose currency has no rate is
 * still listed by the page, it just never wins.
 */
export function cheapest(
  offers: { price: number; currency?: string }[],
  fallback: Offer,
  toUsd?: ToUsd,
): Offer {
  return pick(offers, fallback, toUsd, (a, b) => a < b);
}

/** The dearest of a list of offers — `cheapest` the other way round. */
export function dearest(
  offers: { price: number; currency?: string }[],
  fallback: Offer,
  toUsd?: ToUsd,
): Offer {
  return pick(offers, fallback, toUsd, (a, b) => a > b);
}

function pick(
  offers: { price: number; currency?: string }[],
  fallback: Offer,
  toUsd: ToUsd | undefined,
  better: (a: number, b: number) => boolean,
): Offer {
  const priced = offers
    .filter((o) => isRealPrice(o.price, o.currency, toUsd))
    .map((o) => ({ amount: o.price, currency: code(o.currency) }));
  if (!priced.length) return realOrNone(fallback, toUsd);

  if (priced.every((o) => o.currency === priced[0].currency)) {
    return priced.reduce((best, o) => (better(o.amount, best.amount) ? o : best));
  }

  const inUsd = (o: Offer): number | null => {
    if (o.currency === "USD") return o.amount;
    const usd = toUsd?.(o.amount, o.currency);
    return usd != null && Number.isFinite(usd) ? usd : null;
  };
  const comparable = priced.filter((o) => inUsd(o) != null);
  if (!comparable.length) return realOrNone(fallback, toUsd);
  return comparable.reduce((best, o) => (better(inUsd(o)!, inUsd(best)!) ? o : best));
}

/**
 * What one piece costs: its cheapest store's own price, or the catalogue price
 * when no store has a real price — or no price at all (amount 0, `hasPrice`)
 * when neither is real.
 */
export function itemPrice(item: PricedItem, toUsd?: ToUsd): Offer {
  return cheapest(item.retailers ?? [], { amount: item.priceMin, currency: code(item.currency) }, toUsd);
}

/**
 * What a card shows once a colour may have been picked. A colour variant is
 * another product row whose stores the card does not carry, so it keeps that
 * row's catalogue price (`docs/wiki/known-issues.md`); the piece itself shows
 * `itemPrice`.
 */
export function piecePrice(
  item: PricedItem & { id?: string },
  variant?: { id: string; priceMin: number } | null,
  toUsd?: ToUsd,
): Offer {
  if (variant && variant.id !== item.id) return { amount: variant.priceMin, currency: code(item.currency) };
  return itemPrice(item, toUsd);
}

/**
 * The sum of several pieces in dollars, each taken at `itemPrice` — so a total
 * adds up the very rows printed under it. `inUsd` converts an offer; a currency
 * it cannot convert adds nothing rather than a hryvnia figure read as dollars.
 */
export function totalUsd(
  items: PricedItem[],
  inUsd: (amount: number, currency: string) => number | null,
): number {
  return totalUsdRange(items, inUsd).min;
}

/** `totalUsd` for both ends: the cheapest store of every piece, and the dearest. */
export function totalUsdRange(
  items: (PricedItem & { priceMax?: number })[],
  inUsd: (amount: number, currency: string) => number | null,
): { min: number; max: number } {
  let min = 0;
  let max = 0;
  for (const item of items) {
    const range = itemPriceRange(item, inUsd);
    min += inUsd(range.min.amount, range.min.currency) ?? 0;
    max += inUsd(range.max.amount, range.max.currency) ?? 0;
  }
  return { min, max };
}

/** Both ends of what one piece costs across its stores, each in its store's currency. */
export function itemPriceRange(item: PricedItem & { priceMax?: number }, toUsd?: ToUsd): { min: Offer; max: Offer } {
  const own = code(item.currency);
  const min = itemPrice(item, toUsd);
  // No real price at the bottom means none at the top either.
  if (!hasPrice(min)) return { min, max: min };
  return {
    min,
    max: dearest(item.retailers ?? [], { amount: item.priceMax ?? item.priceMin, currency: own }, toUsd),
  };
}

/**
 * Two ends of a range as one string: "$916–$1,319", or "$2,854" when both ends
 * print the same. Compared after formatting, so $2,854.10 and $2,854.40 — which
 * the shopper reads as the same number — are not shown as a range either.
 */
export function priceRangeText(min: string, max: string): string {
  return min === max ? min : `${min}–${max}`;
}

/** "1 store", "2 stores"; in Ukrainian "1 магазин", "2 магазини", "5 магазинів". */
export function storeCountText(n: number, locale: Locale = "en"): string {
  if (locale === "uk") {
    const form = UK_PLURAL.select(n);
    return `${formatCount(n, locale)} ${UK_STORES[form] ?? UK_STORES.many}`;
  }
  return `${formatCount(n, locale)} ${n === 1 ? "store" : "stores"}`;
}

// Made once, not per call (G2-153): building an Intl formatter costs far more
// than using it, and a page of cards prints hundreds of numbers. And made on
// first use, not when the module loads (G2-164): this module is in the first
// JS of every page, and the first NumberFormat a page builds loads the
// browser's number data — 50–65 ms of a phone's main thread while hydrating.
let enCount: Intl.NumberFormat | undefined;
let ukCount: Intl.NumberFormat | undefined;
let ukPlural: Intl.PluralRules | undefined;
const UK_PLURAL = { select: (n: number) => (ukPlural ??= new Intl.PluralRules("uk-UA")).select(n) };

/** A count with thousands separators: "14,318" (English), "14 318" (Ukrainian). */
export function formatCount(n: number, locale: Locale = "en"): string {
  // Whole counts — all of them in practice — are grouped by hand, exactly as
  // Intl prints them (no-break space in Ukrainian), so no NumberFormat is
  // built at all. The same as `groupDigits` in currency.ts: this file loads in
  // plain Node with no value imports.
  if (Number.isSafeInteger(n) && n >= 0 && !Object.is(n, -0)) {
    const s = String(n);
    return s.length > 3 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, locale === "uk" ? " " : ",") : s;
  }
  const f =
    locale === "uk"
      ? (ukCount ??= new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }))
      : (enCount ??= new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }));
  return f.format(n);
}
