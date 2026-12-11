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
 * Server-side imports convert with a larger table (lib/server/fx) that starts
 * from this one, so the six currencies here have one fallback number each (G2-107).
 */
export const DISPLAY_FALLBACK_RATES: Record<string, number> = {
  EUR: 0.85, GBP: 0.74, UAH: 44, CZK: 21, JPY: 157, TRY: 45,
};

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

  // Step 1: convert source → USD
  let usdAmount = amount;
  const src = sourceCurrency.toUpperCase();
  if (src !== "USD") {
    const srcRate = rates[src];
    if (srcRate && srcRate > 0) usdAmount = amount / srcRate;
  }

  // Step 2: convert USD → target
  const rate = currency === "USD" ? 1 : (rates[currency] ?? 1);
  const value = Math.round(usdAmount * rate);
  const numStr = new Intl.NumberFormat(locale === "uk" ? "uk-UA" : "en-US", { maximumFractionDigits: 0 }).format(value);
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
