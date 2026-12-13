// Checks the product page's size order (G2-145) in plain Node:
//
//   npm run size:check
//
// src/lib/size-order.ts is loaded as is (Node strips the types). The first
// example is the real row from /product/08e76969-… (pass 14, 13.12.2026).
// Exits 1 if any check failed, after printing every result.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { orderSizes } = await import(path.join(ROOT, "src/lib/size-order.ts"));

let failed = 0;
const check = (name, input, expect) => {
  const got = orderSizes(input);
  const ok = JSON.stringify(got) === JSON.stringify(expect);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     got    ${got.join(", ")}\n     expect ${expect.join(", ")}`}`);
  if (!ok) failed++;
};

check(
  "numbers as numbers (real row, pass 14)",
  ["12", "12.5", "13", "14", "15", "16", "17", "18", "19", "20", "3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5"],
  ["3", "3.5", "4", "4.5", "5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "12.5", "13", "14", "15", "16", "17", "18", "19", "20"],
);
check("letters XS…XXL", ["XL", "S", "XXL", "M", "XS", "L"], ["XS", "S", "M", "L", "XL", "XXL"]);
check("2XL and 3XL after XL", ["3XL", "XL", "2XL", "XXS", "M"], ["XXS", "M", "XL", "2XL", "3XL"]);
check("lower case and pairs", ["l", "s/m", "s", "m", "M/L", "xs"], ["xs", "s", "s/m", "m", "M/L", "l"]);
check("decimal comma and ½", ["42", "40,5", "41½", "40"], ["40", "40,5", "41½", "42"]);
check("system names grouped, store's order", ["EU 42", "US 9", "EU 40", "US 7"], ["EU 40", "EU 42", "US 7", "US 9"]);
check("letters, then numbers, then the rest", ["One Size", "32", "M", "28", "S"], ["S", "M", "28", "32", "One Size"]);
check("unknown sizes keep the store's order", ["W32/L30", "One Size", "W30/L32"], ["W32/L30", "One Size", "W30/L32"]);
check("ranges by their first number", ["38/40", "34/36", "42-44"], ["34/36", "38/40", "42-44"]);
check("already in order stays", ["S", "M", "L"], ["S", "M", "L"]);
check("empty", [], []);

const input = ["L", "S"];
orderSizes(input);
const same = input[0] === "L" && input[1] === "S";
console.log(`${same ? "ok  " : "FAIL"} input not changed`);
if (!same) failed++;

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nall size checks passed");
