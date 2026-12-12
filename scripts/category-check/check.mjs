// Checks how the importer files a piece (G2-113) in plain Node:
//
//   npm run category:check
//
// Every name below is a real catalogue row (prod, 11.12.2026) or a trap for the
// rule next to it. normalizeExtract is the importer's own step from a page to a
// product, run here on a page that says only its name (and, where noted, its
// breadcrumbs). Exits 1 if any check failed, after printing every result.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const { normalizeExtract } = await import(path.join(ROOT, "src/lib/server/parser/normalize.ts"));

let failed = 0;
const check = (label, ok, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${extra}`);
  if (!ok) failed++;
};

const parse = (name, breadcrumbs) =>
  normalizeExtract(
    { name, price: "100", currency: "USD", image: "https://example.com/a.jpg", breadcrumbs },
    "https://example.com/p/piece",
  );

// [name, category it must get, breadcrumbs?]
const FILED = [
  // Reported in pass 11.12 — wrong before G2-113.
  ["Black Hellstar Hoodie | Biker Graphic", "tops"],
  ["Stussy Basic Thermal 'Woodland Camo'", "tops"],
  ["GV Gallery Raspberry Hills Realtree Camo Thermal 'Camouflage'", "tops"],
  ["White Saint Etienne Minidress", "dresses"],
  ["Black CU Hooded Minidress", "dresses"],
  ["Black 'The Cami Slip' Minidress", "dresses"],
  ["Bumbag 1,7L", "bags"],
  ["X Breadbox Totebag", "bags"],
  // Reported, but filed right: the store's own page calls it a parka.
  ["Longridge SPZL", "outerwear", ["solebox", "Apparel", "Coats, Jackets & Vests"]],
  // Traps the new words must not spring.
  ["Hellstar Long Sleeve | Skeleton Graphic", "tops"],
  ["Leather Biker Jacket", "outerwear"],
  ["Biker Shorts", "shorts"],
  ["Thermal Jacket", "outerwear"],
  ["Thermal Leggings", "bottoms"],
  ["Pillow Slide", "footwear"],
  ["TOWELLING POLO", "tops"],
  ["Gray adidas Edition Optime Training Low Support Sport Bra", "tops"],
  ["Blush Beige Cashmere Scarf", "accessories"],
  ["Fish and Chips Cotton Tee | Burberry® Official", "tops"],
  // Nicknames in quotes and colour clauses are not the piece.
  ["Air Jordan 6 Retro 'Cap and Gown'", "footwear"],
  ["Stranger Things x Nike Air Max 1 'Steve Harrington'", "footwear"],
  ["Polo Ralph Lauren Recycled Polyester Ripstop Gorham Jacket 'Polo Black'", "outerwear"],
  ["Reversible Check Snowdon Puffer Jacket in Black watch check - Men | Burberry® Official", "outerwear"],
  ["McDonald's x adidas T-Mac 1 'T-Mac Sauce'", "footwear"],
  ["MLB New York Yankees Base Runner '47 Clean Up", "accessories"],
  ["лыжный костюм Track из коллаборации с Alpine Race", "jumpsuits"],
  ["Denim Tears Peace Wreath Thermal 'Black/White'", "tops"],
  ["Women's Classic Hoodie", "tops"],
  ["Solace Tie Back Racer Vest - Black/Pink", "tops"],
  ["Silk Tie", "accessories"],
  ["PUMA Future Cat Studs", "footwear", ["Football", "Boots"]],
  // Words of the goods list that are also sneakers or colours.
  ["ASICS Gel Cumulus 16 'Pure Silver Cocoa Powder'", "footwear", ["Sneakers"]],
  ["Nike Book 1 'Halloween'", "footwear", ["Shoes", "Basketball"]],
  ["Song for the Mute x adidas Adistar Cushion 'Shadow Green Bold Onix'", "footwear"],
  ["Toy Story x adidas Adistar Control 5 'Buzz Lightyear'", "footwear"],
];
for (const [name, want, crumbs] of FILED) {
  const p = parse(name, crumbs);
  check(`${name} → ${want}`, p.category === want && !p.notCatalogue, p.category === want ? "" : ` (got ${p.category})`);
}

// Goods the catalogue has no place for: recognised, so the collect report says
// so. Collect still imports them until David decides (SKIP_NOT_CATALOGUE).
const NOT_CATALOGUE = [
  ["Caran d'Ache Watercolor Pencils Collaboration With Paul Smith", "stationery"],
  ["Beyond Wear Setting and Refining Powder – Fair - Women | Burberry® Official", "beauty"],
  ["Burberry Brit Matte Lip Veil – Russet No.93 in Russet 93 - Women", "beauty"],
  ["Her Parfum 30ml - Women | Burberry® Official", "beauty"],
  ["Monogram Black & Grey Underwear Pack", "underwear"],
  ["ESSENTIAL BOXERS PACK BLACK & WHITE", "underwear"],
  ["Black Josephina Thong", "underwear"],
  ["MOD TRFL Towel", "home"],
  ["Check Cotton Towel in Sand beige | Burberry® Official", "home"],
  ["ETRO HOME Arnica Pegaso Corduroy Cushion", "home"],
  ["TRUDON Isla De Oro Candle", "home"],
  ["Assouline Nutella Hardcover Book", "book"],
  ["Supreme x The Crow Kubrick Figure 1000% 'Black'", "collectible"],
];
for (const [name, want] of NOT_CATALOGUE) {
  const p = parse(name);
  check(`${name} → recognised (${want})`, p.notCatalogue === want, p.notCatalogue === want ? "" : ` (got ${p.notCatalogue ?? p.category})`);
}

// A trail that files it elsewhere wins over the word: a swimwear "bra" is a bikini top.
{
  const p = parse("Lindie Bra", ["Swimwear", "Bikini Tops"]);
  check("Lindie Bra under Swimwear → swimwear, kept", p.category === "swimwear" && !p.notCatalogue, ` (got ${p.category}/${p.notCatalogue})`);
}

{
  const { SKIP_NOT_CATALOGUE } = await import(path.join(ROOT, "src/lib/taxonomy/not-catalogue.ts"));
  check("collect keeps importing such pages until David decides (SKIP_NOT_CATALOGUE off)", SKIP_NOT_CATALOGUE === false);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
