/** Stand-in for fx.ts: fixed rates, units of the currency per 1 USD. */
const RATES: Record<string, number> = { USD: 1, EUR: 0.5, GBP: 0.8 };

export interface Converted {
  usd: number;
  rate: number;
  asOf: string;
  live: boolean;
}

export async function toUsd(amount: number, currency: string): Promise<Converted | null> {
  const rate = RATES[(currency ?? "").trim().toUpperCase()];
  if (!rate || !Number.isFinite(amount)) return null;
  return { usd: Math.round((amount / rate) * 100) / 100, rate, asOf: "2026-12-08", live: false };
}
