/**
 * What the price journal (`price_changes`) records of a person's own price
 * edits in the product editor (G2-74, G2-76). The daily check reads it back:
 * a store price a person set is never overwritten, only held for review, and
 * neither is the product's own price when a person set that by hand.
 *
 * Pure: no database. The editor's route writes the rows.
 */

/**
 * `price_changes.url` of a row that journals the product's own price
 * (`price_min`) set by hand, with no store's price changed in the same save.
 * Not a link: no store entry has it, so it never mixes with a store's history.
 */
export const PRODUCT_PRICE_URL = "product:price";

type StorePrice = { url?: string; price?: number; currency?: string; name?: string };

export type PriceSnapshot = {
  retailers: unknown;
  price_min?: number | null;
  currency?: string | null;
};

export type JournalRow = {
  product_id: string;
  url: string;
  store: string | null;
  old_price: number;
  new_price: number;
  currency: string | null;
  applied: boolean;
  reason: string;
};

const list = (v: unknown): StorePrice[] => (Array.isArray(v) ? (v as StorePrice[]).filter((r) => r && typeof r === "object") : []);

/**
 * The `manual` rows for one editor save: one per store whose price it
 * changed; and, when it changed no store's price but did change the
 * product's own price, one row for that (`PRODUCT_PRICE_URL`).
 */
export function manualPriceRows(id: string, before: PriceSnapshot, after: PriceSnapshot): JournalRow[] {
  const was = list(before.retailers);
  const rows: JournalRow[] = list(after.retailers)
    .filter((r) => r.url)
    .flatMap((r) => {
      const old = was.find((b) => b.url === r.url);
      const price = Number(r.price) || 0;
      if (!old || (Number(old.price) || 0) === price) return [];
      return [{
        product_id: id, url: r.url as string, store: r.name ?? null, old_price: Number(old.price) || 0,
        new_price: price, currency: r.currency ?? old.currency ?? null, applied: true, reason: "manual",
      }];
    });
  if (rows.length) return rows;

  const oldMin = Number(before.price_min) || 0;
  const newMin = Number(after.price_min) || 0;
  if (newMin > 0 && Math.abs(newMin - oldMin) >= 0.01) {
    rows.push({
      product_id: id, url: PRODUCT_PRICE_URL, store: null, old_price: oldMin, new_price: newMin,
      currency: after.currency ?? before.currency ?? null, applied: true, reason: "manual",
    });
  }
  return rows;
}
