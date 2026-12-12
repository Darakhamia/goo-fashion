// Checks that a total equals the sum of the rows printed above it (G2-129),
// in plain Node:
//
//   npm run total:check
//
// Loads src/lib/shown-total.ts and the site's one price formula
// (`applyFormat`, src/lib/currency.ts) as they are — Node strips the types.
// Three baskets in euros and pounds, each read in dollars, euros, pounds and
// hryvnias, in English and Ukrainian. Exits 1 if any check failed, after
// printing every result.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { shownAmount, shownSum, shownTotal } = await import(path.join(ROOT, "src/lib/shown-total.ts"));
const { applyFormat } = await import(path.join(ROOT, "src/lib/currency.ts"));

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
};

// Rates as the site keeps them: units per 1 USD.
const RATES = { EUR: 0.8537, GBP: 0.7413, UAH: 41.62, CZK: 21, JPY: 157, TRY: 45 };

// ── Reading a printed price back ─────────────────────────────────────────────
check('"$1,016" → 1016', shownAmount("$1,016") === 1016);
check('"1 016 €" (narrow space) → 1016', shownAmount("1 016 €") === 1016);
check('"₴4 444" → 4444', shownAmount("₴4 444") === 4444);
check('"55 €" → 55', shownAmount("55 €") === 55);

// ── Three baskets: rows in store currencies ──────────────────────────────────
const BASKETS = {
  // The 12.12 walk-through look: rows $64 + $130 + $214, old total $407.
  "euro look (top, bottom, shoes)": [
    { amount: 54.5, currency: "EUR" },
    { amount: 110.6, currency: "EUR" },
    { amount: 182.5, currency: "EUR" },
  ],
  "pounds and euros mixed": [
    { amount: 39.4, currency: "GBP" },
    { amount: 71.3, currency: "GBP" },
    { amount: 88.45, currency: "EUR" },
    { amount: 129, currency: "USD" },
  ],
  "five pieces in pounds, one without a price": [
    { amount: 24.6, currency: "GBP" },
    { amount: 52.35, currency: "GBP" },
    { amount: 97.7, currency: "GBP" },
    { amount: 0, currency: "GBP" },
    { amount: 140.2, currency: "GBP" },
    { amount: 18.9, currency: "GBP" },
  ],
};

let oldWouldDiffer = 0;
for (const [name, lines] of Object.entries(BASKETS)) {
  for (const display of ["USD", "EUR", "GBP", "UAH"]) {
    for (const locale of ["en", "uk"]) {
      const format = (amount, source) => applyFormat(amount, display, RATES, source ?? "USD", locale);
      // What the rows print, and their sum by hand.
      const rows = lines.filter((l) => l.amount > 0).map((l) => format(l.amount, l.currency));
      const byHand = rows.reduce((s, r) => s + Number(r.replace(/\D/g, "")), 0);
      const total = shownTotal(lines, format, display);
      check(
        `${name} · ${display} · ${locale}: total = sum of rows`,
        shownAmount(total) === byHand && shownSum(lines, format) === byHand && total === format(byHand, display),
        `${rows.join(" + ")} = ${total}`,
      );
      // The old way: convert the unrounded sum once.
      const usd = lines.reduce((s, l) => s + (l.amount > 0 ? (l.currency === "USD" ? l.amount : l.amount / RATES[l.currency]) : 0), 0);
      if (shownAmount(applyFormat(usd, display, RATES, "USD", locale)) !== byHand) oldWouldDiffer++;
    }
  }
}
// The baskets are worth checking only if the old sum got some of them wrong.
check("the old single rounding misses the row sum in some of these cases", oldWouldDiffer > 0, `${oldWouldDiffer} cases`);

// ── Rows themselves are untouched ────────────────────────────────────────────
check("a row prints as before (€54.50 read in dollars)", applyFormat(54.5, "USD", RATES, "EUR") === "$64");
check("nothing to add → zero", shownAmount(shownTotal([], (a) => applyFormat(a, "USD", RATES), "USD")) === 0);

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
