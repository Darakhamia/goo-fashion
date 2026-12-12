/**
 * A total that equals the sum of the rows printed above it (G2-129).
 *
 * Each row is printed in whole units of the reader's currency: €54.99 reads
 * "55 €", and a dollar row converted to euros is rounded on its own. The total
 * used to be rounded once, from the unrounded sum, so three rows of $64, $130
 * and $214 sat over a "Total $407". Here the total adds the rows exactly as
 * they are printed, and prints that.
 *
 * The rows are read back from the very function that prints them
 * (`formatPrice` in the browser, `applyFormat` on the server), so the sum can
 * never round differently from the rows. Free of React and of the network: CI
 * runs `scripts/shown-total-check.mjs` against it in plain Node.
 */

/** Prints an amount in the reader's currency; `sourceCurrency` is the amount's own (default USD). */
export type FormatPrice = (amount: number, sourceCurrency?: string) => string;

/** A row's price in its store's currency. An amount of 0 or less prints no price and adds nothing. */
export interface ShownLine {
  amount: number;
  currency?: string;
}

/**
 * The whole number a printed price reads: "$1,016", "1 016 €" and "₴1 016"
 * are all 1016. Every currency the site prints has no decimals
 * (`applyFormat`), so the digits are the amount.
 */
export function shownAmount(text: string): number {
  const digits = text.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

/** The sum of the rows as printed, in whole units of the reader's currency. */
export function shownSum(lines: ShownLine[], format: FormatPrice): number {
  let sum = 0;
  for (const line of lines) {
    if (!(line.amount > 0)) continue;
    sum += shownAmount(format(line.amount, (line.currency || "USD").trim().toUpperCase() || "USD"));
  }
  return sum;
}

/**
 * The total printed under the rows: their printed prices added up. `display`
 * is the reader's currency — the one `format` prints in — so the sum goes back
 * through `format` unchanged ("408 €" stays 408 €).
 */
export function shownTotal(lines: ShownLine[], format: FormatPrice, display: string): string {
  return format(shownSum(lines, format), display);
}

/**
 * The lowest and highest of several printed totals, compared by the figures
 * they print — never by the unrounded sums behind them, which can order two
 * totals a dollar apart the other way round ("from $102 to $100"). Undefined
 * for an empty list.
 */
export function shownEnds(labels: string[]): { low: string; high: string } | undefined {
  if (!labels.length) return undefined;
  let low = labels[0];
  let high = labels[0];
  for (const label of labels) {
    if (shownAmount(label) < shownAmount(low)) low = label;
    if (shownAmount(label) > shownAmount(high)) high = label;
  }
  return { low, high };
}
