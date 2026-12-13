/**
 * The order a product page lists sizes in (G2-145). Stores send them in any
 * order — "12, 12.5 … 20, 3 … 11.5" sorted as text — so the page puts them
 * back in the order a person reads a size chart:
 *
 *   1. letter sizes, smallest first: XXS, XS, S, M, L, XL, XXL, 3XL…
 *      ("S/M" sits between S and M);
 *   2. number sizes, smallest first, as numbers: 3, 3.5, 11.5, 12, 20.
 *      Sizes with a system name ("EU 40", "US 8") are grouped by that name,
 *      in the order the store first lists them, then by number;
 *   3. anything else ("One Size", "W30/L32" with no rule here), as the store
 *      listed it.
 *
 * The sort is stable: two sizes with the same place keep the store's order.
 */

const LETTER_RANK: Record<string, number> = {
  XXXS: 0, "3XS": 0,
  XXS: 1, "2XS": 1,
  XS: 2,
  S: 3,
  M: 4,
  L: 5,
  XL: 6,
  XXL: 7, "2XL": 7,
  XXXL: 8, "3XL": 8,
  XXXXL: 9, "4XL": 9,
  XXXXXL: 10, "5XL": 10,
  "6XL": 11,
};

/** "S" → 3, "S/M" → 3.5, "XL-XXL" → 6.5; not a letter size → null. */
function letterRank(size: string): number | null {
  const s = size.trim().toUpperCase().replace(/\s+/g, "");
  if (s in LETTER_RANK) return LETTER_RANK[s];
  const pair = s.split(/[/-]/);
  if (pair.length === 2 && pair[0] in LETTER_RANK && pair[1] in LETTER_RANK) {
    return (LETTER_RANK[pair[0]] + LETTER_RANK[pair[1]]) / 2;
  }
  return null;
}

/** "EU 42" → { system: "EU", value: 42 }; "10½" → 10.5; "38/40" → 38; else null. */
function numberSize(size: string): { system: string; value: number } | null {
  const m = size.trim().match(/^([A-Za-z]{1,3})?\s*(\d+(?:[.,]\d+)?)\s*(½|1\/2)?(?:\s*[/-]\s*\d+(?:[.,]\d+)?)?$/);
  if (!m) return null;
  const value = parseFloat(m[2].replace(",", ".")) + (m[3] ? 0.5 : 0);
  return { system: (m[1] ?? "").toUpperCase(), value };
}

/** The sizes in chart order; the input is not changed. */
export function orderSizes(sizes: readonly string[]): string[] {
  const systems: string[] = [];
  const keyed = sizes.map((size, index) => {
    const letter = letterRank(size);
    if (letter !== null) return { size, index, group: 0, sub: 0, value: letter };
    const num = numberSize(size);
    if (num) {
      if (!systems.includes(num.system)) systems.push(num.system);
      return { size, index, group: 1, sub: systems.indexOf(num.system), value: num.value };
    }
    return { size, index, group: 2, sub: 0, value: 0 };
  });
  keyed.sort((a, b) => a.group - b.group || a.sub - b.sub || a.value - b.value || a.index - b.index);
  return keyed.map((k) => k.size);
}
