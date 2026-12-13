"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CURRENCIES,
  DISPLAY_FALLBACK_RATES as FALLBACK_RATES,
  applyFormat,
  ratesToUsd,
  type CurrencyCode,
} from "@/lib/currency";
import type { ToUsd } from "@/lib/price";
import { useLocale } from "@/lib/context/locale-context";

// ── Supported currencies ───────────────────────────────────────────────────
// The table lives in lib/currency, where the server's meta prices read it too;
// re-exported for the components that import it from here.
export { CURRENCIES, type CurrencyCode, type CurrencyInfo } from "@/lib/currency";

// ── Format helper ──────────────────────────────────────────────────────────
// Lives in lib/currency so the server's meta prices use the same formula
// (G2-107); re-exported for the components that import it from here.
export { applyFormat } from "@/lib/currency";

// ── Cache keys ─────────────────────────────────────────────────────────────
const RATES_CACHE_KEY = "goo-exchange-rates";
const CURRENCY_KEY    = "goo-currency";
const CACHE_TTL       = 3_600_000; // 1 h

interface RateCache { rates: Record<string, number>; ts: number }

/** Same currencies with the same rates — a new object with the old values. */
function sameRates(a: Record<string, number>, b: Record<string, number>): boolean {
  if (a === b) return true;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => a[k] === b[k]);
}

// ── Context ────────────────────────────────────────────────────────────────
interface CurrencyContextValue {
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  /** Format a price for display. Pass sourceCurrency when the amount is not in USD. */
  formatPrice: (amount: number, sourceCurrency?: string) => string;
  /**
   * Any amount in USD by the current rates, for summing a total; 0 for a
   * currency without a rate — it is not a price in dollars (G2-128).
   */
  convertToUsd: (amount: number, sourceCurrency: string) => number;
  /**
   * Whether `convertToUsd` actually knows this currency. For one it does not,
   * that function gives 0 — fine for summing a cart, wrong for writing a
   * catalogue price.
   */
  canConvert: (sourceCurrency: string) => boolean;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency:      "USD",
  setCurrency:   () => {},
  formatPrice:   (n) => `$${n.toLocaleString()}`,
  convertToUsd:  (n, c) => (c.toUpperCase() === "USD" ? n : 0),
  canConvert:    (c) => c.toUpperCase() === "USD",
});

// ── Provider ───────────────────────────────────────────────────────────────
/**
 * `initialRates` is the table the server priced the page with (the root layout
 * passes `storefrontRates()`), so the first HTML — all a crawler sees, /api/
 * being closed to it in robots.txt — prints the same dollars as the title and
 * the JSON-LD (G2-107). The browser then asks /api/exchange-rates, which hands
 * out the same table.
 */
export function CurrencyProvider({
  children,
  initialRates,
}: {
  children: React.ReactNode;
  initialRates?: Record<string, number>;
}) {
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");
  const [rates, setRatesState]      = useState<Record<string, number>>(initialRates ?? FALLBACK_RATES);
  const { locale } = useLocale();

  // The cache and /api/exchange-rates usually hand back the very table the
  // page was rendered with. Keeping the old object then means no new
  // formatPrice and no re-render of every price on the page (G2-154).
  const setRates = useCallback((next: Record<string, number>) => {
    setRatesState((prev) => (sameRates(prev, next) ? prev : next));
  }, []);

  // Restore saved currency preference
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CURRENCY_KEY) as CurrencyCode | null;
      if (saved && CURRENCIES.some((c) => c.code === saved)) {
        setCurrencyState(saved);
      }
    } catch { /* ignore */ }
  }, []);

  // Fetch live rates (base USD), cache 1 h
  useEffect(() => {
    const load = async () => {
      try {
        const cached = localStorage.getItem(RATES_CACHE_KEY);
        if (cached) {
          const parsed: RateCache = JSON.parse(cached);
          // A copy saved before G2-128 has only the switcher's six currencies:
          // taking it would drop A$ and friends back to "no price" for an hour.
          // Only a copy that covers every currency the page was given is used.
          const complete = Object.keys(initialRates ?? FALLBACK_RATES).every((c) => parsed.rates?.[c] > 0);
          if (complete && Date.now() - parsed.ts < CACHE_TTL) {
            setRates(parsed.rates);
            return;
          }
        }
      } catch { /* ignore stale cache */ }

      try {
        const res = await fetch("/api/exchange-rates");
        if (!res.ok) throw new Error("rate fetch failed");
        const rates: Record<string, number> = await res.json();
        setRates(rates);
        localStorage.setItem(RATES_CACHE_KEY, JSON.stringify({ rates, ts: Date.now() } satisfies RateCache));
      } catch {
        // Keep what the page was rendered with; the fallback table only when
        // there was none (G2-107).
        if (!initialRates) setRates(FALLBACK_RATES);
      }
    };
    load();
  }, [initialRates, setRates]);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    try { localStorage.setItem(CURRENCY_KEY, c); } catch { /* ignore */ }
  }, []);

  const convertToUsd = useCallback(
    (amount: number, sourceCurrency: string): number => {
      // A currency without a rate adds nothing (G2-128), as in `totalUsd`
      // (lib/price): before, A$34.99 was added to the bag as $34.99.
      return ratesToUsd(rates)(amount, sourceCurrency) ?? 0;
    },
    [rates],
  );

  const canConvert = useCallback(
    (sourceCurrency: string): boolean => {
      const src = sourceCurrency.toUpperCase();
      return src === "USD" || (rates[src] ?? 0) > 0;
    },
    [rates],
  );

  const formatPrice = useCallback(
    (amount: number, sourceCurrency?: string) =>
      applyFormat(amount, currency, rates, sourceCurrency ?? "USD", locale),
    [currency, rates, locale],
  );

  // One object per change, not per render: otherwise every useCurrency()
  // consumer re-renders whenever the provider does (G2-154).
  const value = useMemo(
    () => ({ currency, setCurrency, formatPrice, convertToUsd, canConvert }),
    [currency, setCurrency, formatPrice, convertToUsd, canConvert],
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────────────────
export function useCurrency() {
  return useContext(CurrencyContext);
}

/**
 * The browser's rates as the `ToUsd` that lib/price compares mixed-currency
 * offers with: null for a currency there is no rate for, so it never wins.
 */
export function useToUsd(): ToUsd {
  const { convertToUsd, canConvert } = useContext(CurrencyContext);
  return useCallback(
    (amount: number, currency: string) => (canConvert(currency) ? convertToUsd(amount, currency) : null),
    [convertToUsd, canConvert],
  );
}
