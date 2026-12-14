/**
 * The currencies prices are shown in: code, sign, and which side of the amount
 * the sign goes.
 *
 * One table for the currency switcher (client), the meta-tag and JSON-LD prices
 * (server) and the plan labels. Plain data and pure functions — no React, no
 * server imports — so any of them can import it.
 */

export type CurrencyCode = "USD" | "EUR" | "GBP" | "UAH" | "CZK" | "JPY" | "TRY";

export interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  position: "prefix" | "suffix";
  name: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "USD", symbol: "$",  position: "prefix", name: "US Dollar" },
  { code: "EUR", symbol: "€",  position: "suffix", name: "Euro" },
  { code: "GBP", symbol: "£",  position: "prefix", name: "Pound" },
  { code: "UAH", symbol: "₴",  position: "suffix", name: "Hryvnia" },
  { code: "CZK", symbol: "Kč", position: "suffix", name: "Koruna" },
  { code: "JPY", symbol: "¥",  position: "prefix", name: "Yen" },
  { code: "TRY", symbol: "₺",  position: "suffix", name: "Lira" },
];

/**
 * Approximate rates, USD base (units per 1 USD), that the storefront prices with
 * until the browser has fetched live ones — and for good where it cannot: the
 * server render and a crawler, for which /api/ is closed in robots.txt. So the
 * dollar figure in the page's first HTML is always amount ÷ these, which is
 * also what product JSON-LD states (lib/seo) to match it.
 *
 * Every currency a store can price in is here, not only the ones the switcher
 * shows (G2-128): the list is the importer's (`ISO_CODES`,
 * lib/server/product-fields). Before, only the switcher's six were, and an
 * Australian store's A$34.99 was printed as "$35". Server imports convert with
 * the same numbers when the provider is down (lib/server/fx, G2-107).
 */
export const DISPLAY_FALLBACK_RATES: Record<string, number> = {
  EUR: 0.85, GBP: 0.74, UAH: 44, CZK: 21, JPY: 157, TRY: 45,
  PLN: 3.6, SEK: 9.5, NOK: 10.2, DKK: 6.4, CHF: 0.8, CAD: 1.37,
  AUD: 1.5, NZD: 1.65, RUB: 80, INR: 88, CNY: 7.1, KRW: 1380,
  HKD: 7.8, SGD: 1.28, AED: 3.67, BRL: 5.4, MXN: 18.5, ILS: 3.3,
  RON: 4.3, HUF: 335, BGN: 1.66, ZAR: 17.5, THB: 32, TWD: 30,
};

// One `Intl.NumberFormat` per language and digit count, made on first use
// (G2-153). Building one costs far more than calling it: a category page of
// cards made ~950 of them, 142 ms on a phone. price.ts keeps its own copy —
// both files load in plain Node with no value imports.
const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>();
function numberFormat(locale: "en" | "uk", maximumFractionDigits: number): Intl.NumberFormat {
  const key = `${locale}:${maximumFractionDigits}`;
  let f = NUMBER_FORMATS.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale === "uk" ? "uk-UA" : "en-US", { maximumFractionDigits });
    NUMBER_FORMATS.set(key, f);
  }
  return f;
}

/**
 * A whole number with thousands separators exactly as `Intl.NumberFormat`
 * prints it for en-US ("1,016") and uk-UA ("1 016", with a no-break space),
 * without building one (G2-164). The first NumberFormat a page makes loads
 * the browser's number data: 50–65 ms of a phone's main thread, and every
 * page printed a price while hydrating. Anything but a safe non-negative
 * integer goes to Intl. price.ts keeps its own copy (see above).
 */
export function groupDigits(n: number, locale: "en" | "uk"): string | null {
  if (!Number.isSafeInteger(n) || n < 0 || Object.is(n, -0)) return null;
  const s = String(n);
  return s.length > 3 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, locale === "uk" ? " " : ",") : s;
}

/**
 * A price as the storefront prints it. `amount` is in `sourceCurrency`
 * (default USD), `currency` is the one to show, `rates` are USD-based
 * (`rates.EUR = 0.92` means $1 = €0.92).
 *
 * The one formula for every price on a page and in its head (G2-107): the
 * browser's `formatPrice` (currency-context) and the server's title,
 * description and JSON-LD (lib/seo) both call it, with the same rate table —
 * the one the root layout hands the browser (`storefrontRates`, lib/server/fx).
 * Before, the head priced €49 at the fallback 0.85 ("$58 at 1 store") while
 * the page, once the browser had live rates, printed "From $53".
 */
export function applyFormat(
  amount: number,
  currency: CurrencyCode,
  rates: Record<string, number>,
  sourceCurrency = "USD",
  /** The site's language: "$1,016" in English, "$1 016" in Ukrainian (G2-105). */
  locale: "en" | "uk" = "en",
): string {
  const info = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];

  // Step 1: convert source → USD. A currency without a rate is never printed
  // as dollars (G2-128): "35 XYZ" says what the store asks, "$35" would lie.
  const usdAmount = ratesToUsd(rates)(amount, sourceCurrency);
  if (usdAmount == null) {
    const own = numberFormat(locale, 2).format(amount);
    return `${own} ${sourceCurrency.trim().toUpperCase()}`;
  }

  // Step 2: convert USD → target
  const rate = currency === "USD" ? 1 : (rates[currency] ?? 1);
  const value = Math.round(usdAmount * rate);
  const numStr = groupDigits(value, locale) ?? numberFormat(locale, 0).format(value);
  return withCurrencySymbol(numStr, info);
}

/**
 * An amount on the dollar scale by `rates`, or null for a currency the table
 * lacks — the browser's `useToUsd` (currency-context) as a plain function, so
 * the server adds an outfit's total exactly as its page does.
 */
export function ratesToUsd(rates: Record<string, number>): (amount: number, currency: string) => number | null {
  return (amount, currency) => {
    const code = (currency || "USD").trim().toUpperCase();
    if (code === "USD") return amount;
    const rate = rates[code];
    return rate && rate > 0 ? amount / rate : null;
  };
}

/**
 * An amount in dollars by `DISPLAY_FALLBACK_RATES`, or null for a currency
 * the table lacks. Judges whether a price is real (`isRealPrice`, G2-98) the
 * same way on every page, server and browser, without waiting for live rates.
 */
export function fallbackToUsd(amount: number, currency: string): number | null {
  const code = (currency || "USD").trim().toUpperCase();
  if (code === "USD") return amount;
  const rate = DISPLAY_FALLBACK_RATES[code];
  return rate && rate > 0 ? amount / rate : null;
}

/** The table's entry for an exact ISO code, or undefined for one it does not list. */
export function currencyInfo(code: string): CurrencyInfo | undefined {
  return CURRENCIES.find((c) => c.code === code);
}

/** The sign of a listed currency: "₴" for "UAH". */
export function currencySymbol(code: CurrencyCode): string {
  return currencyInfo(code)?.symbol ?? code;
}

/**
 * An already-formatted amount with the currency's sign in its conventional
 * place: "$120" before, "120 €" after (with a space).
 */
export function withCurrencySymbol(amount: string, currency: Pick<CurrencyInfo, "symbol" | "position">): string {
  return currency.position === "prefix" ? `${currency.symbol}${amount}` : `${amount} ${currency.symbol}`;
}
