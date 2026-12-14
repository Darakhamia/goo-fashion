// Checks the junk-colour rule (G2-159) in plain Node:
//
//   npm run colour:check
//
// Names with no Latin or Cyrillic letter ("纯灰/粉笔白/核心黑", prod
// /product/08e76969-…) and names of a thing ("SPORTS BOTTLE", 56 Hellstar
// rows, 13.12.2026) are neither imported nor shown. Real colours — the
// catalogue's own, including odd ones — must survive. Exits 1 on any failure.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { isJunkColourName, shownColourName } = await import(path.join(ROOT, "src/lib/colour-name.ts"));
const { looksLikeColourLabel } = await import(path.join(ROOT, "src/lib/server/product-fields.ts"));
const { chooseColour } = await import(path.join(ROOT, "src/lib/server/parser/colour-choice.ts"));

let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) failed++;
};

const JUNK = [
  "纯灰/粉笔白/核心黑", "纯灰", "核心黑", "黒", "ブラック", "블랙", "黑色 / 白色",
  "SPORTS BOTTLE", "Sports Bottle", "Water Bottle", "Sticker", "Sticker Pack",
  "Poster", "Keychain", "Key Ring", "Lanyard", "Lighter", "Cigarette Lighter", "Mug", "Gift Card",
];
const GOOD = [
  "Black", "Core Black", "Cloud White", "Bottle Green", "BOTTLE GREEN", "Babymetal Storm",
  "Beige/White", "Off-White", "Navy Marl", "Sail/Black-Gum", "NEGROLILA", "ECRU",
  "OLIVE BROWN", "Aurora Ruby", "Multi", "Camo", "Noir", "Grün", "Blé", "Чорний",
  "Чёрный", "Сірий меланж", "grey/white/leather", "Black 黑色", "Jet Black",
  "Lighter Blue", "Lighter Grey", "Light Grey",
];

for (const c of JUNK) {
  check(`junk:   ${c}`, isJunkColourName(c) && shownColourName(c) === "" && !looksLikeColourLabel(c));
}
for (const c of GOOD) {
  check(`kept:   ${c}`, !isJunkColourName(c) && shownColourName(c) === c && looksLikeColourLabel(c));
}
check("empty is not junk", !isJunkColourName("") && shownColourName(undefined) === "");

// The page's choice: a junk answer from a stating place loses to a real one.
const ctx = { name: "Hellstar Sports Bottle Hoodie", brand: "Hellstar" };
check(
  "chooseColour skips 纯灰 and takes Grey",
  chooseColour([{ value: "纯灰/粉笔白/核心黑", origin: "data" }, { value: "Grey", origin: "label" }], ctx)?.value === "Grey",
);
check(
  "chooseColour skips SPORTS BOTTLE and takes Black",
  chooseColour([{ value: "SPORTS BOTTLE", origin: "swatch" }, { value: "Black", origin: "text" }], ctx)?.value === "Black",
);
check(
  "chooseColour returns nothing when only junk is offered",
  chooseColour([{ value: "SPORTS BOTTLE", origin: "data" }, { value: "核心黑", origin: "label" }], ctx) === undefined,
);
check(
  "chooseColour keeps Bottle Green",
  chooseColour([{ value: "Bottle Green", origin: "data" }], ctx)?.value === "Bottle Green",
);

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nall colour-name checks passed");
