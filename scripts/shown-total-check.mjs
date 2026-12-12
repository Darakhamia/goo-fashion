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
const { shownAmount, shownEnds, shownSum, shownTotal } = await import(path.join(ROOT, "src/lib/shown-total.ts"));
const { piecePrice } = await import(path.join(ROOT, "src/lib/price.ts"));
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

// ── Builder with a colour picked: the total takes the colour's price ─────────
// The row of a piece with a picked colour prints the variant's catalogue price
// (`piecePrice`), not the base piece's store price; the total adds that row.
{
  const toUsd = (amount, c) => (c === "USD" ? amount : RATES[c] ? amount / RATES[c] : null);
  const format = (amount, source) => applyFormat(amount, "USD", RATES, source ?? "USD");
  const jacket = { id: "base", priceMin: 199, currency: "EUR", retailers: [{ price: 182.5, currency: "EUR" }] };
  const black = { id: "black", priceMin: 231.4 };
  const tee = { id: "tee", priceMin: 54.5, currency: "EUR", retailers: [{ price: 54.5, currency: "EUR" }] };
  const rows = [piecePrice(jacket, black, toUsd), piecePrice(tee, null, toUsd)];
  const printed = rows.map((o) => format(o.amount, o.currency));
  const total = shownTotal(rows, format, "USD");
  check("builder: a picked colour's row is in the total", shownAmount(total) === printed.reduce((s, r) => s + shownAmount(r), 0),
    `${printed.join(" + ")} = ${total}`);
  // The variant keeps the piece's currency: €231.40 → $271; the base piece's store is €182.50 → $214.
  check("builder: the colour's price, not the base piece's", printed[0] === "$271" && printed[1] === "$64" && total === "$335",
    `${printed[0]} (base piece would be ${format(182.5, "EUR")})`);
}

// ── Style pages: "from … to …" picks its ends by the printed totals ──────────
// Each printed total is a sum of rounded rows, so it can be up to half a dollar
// per row off the unrounded sum: a look summing $100.9 unrounded can print
// $102, one summing $101.2 can print $100. Picked by the unrounded sums, the
// page read "from $102 to $100"; picked by the printed figures, it cannot.
{
  const ends = shownEnds(["$102", "$100", "$1,016", "$99"]);
  check('style page: low end is the smallest printed total', ends?.low === "$99", ends?.low);
  check('style page: high end is the largest printed total', ends?.high === "$1,016", ends?.high);
  const two = shownEnds(["$102", "$100"]);
  check('style page: never "from $102 to $100"', two?.low === "$100" && two?.high === "$102", `from ${two?.low} to ${two?.high}`);
  check("style page: nothing priced → no range", shownEnds([]) === undefined);
}

// ── Rows themselves are untouched ────────────────────────────────────────────
check("a row prints as before (€54.50 read in dollars)", applyFormat(54.5, "USD", RATES, "EUR") === "$64");
check("nothing to add → zero", shownAmount(shownTotal([], (a) => applyFormat(a, "USD", RATES), "USD")) === 0);

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
