// Checks the storefront product name (G2-93) in plain Node:
//
//   npm run name:check
//
// src/lib/product-name.ts is loaded as is (Node strips the types). The 30 names
// below (and the G2-98 tails) are real catalogue rows (prod, 10.12.2026) with what the shop window
// shows for them. Exits 1 if any check failed, after printing every result.
// The import's own cleaning (`tidyProductName`, G2-123) is checked at the end;
// it needs the "@/…" loader `npm run name:check` registers.
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const { displayProductName, isArticleCode } = await import(path.join(ROOT, "src/lib/product-name.ts"));
const { tidyProductName, cleanName } = await import(path.join(ROOT, "src/lib/server/product-fields.ts"));

let failed = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra}`);
  if (!ok) failed++;
};

// ── 30 real names: before → after ──────────────────────────────────────────
const CATALOGUE = [
  {"name": "M-MILI083C-C68", "brand": "New Rock", "category": "footwear", "subcategory": "Boots", "colors": ["Black"], "expect": "Black Boots M-MILI083C-C68"},
  {"name": "M-994-C19", "brand": "New Rock", "category": "footwear", "subcategory": "Boots", "colors": ["Black"], "expect": "Black Boots M-994-C19"},
  {"name": "M-WALL106N-C15", "brand": "New Rock", "category": "footwear", "subcategory": "Boots", "colors": ["Black"], "expect": "Black Boots M-WALL106N-C15"},
  {"name": "M-724-C1", "brand": "New Rock", "category": "footwear", "subcategory": "Boots", "colors": ["NEGROLILA"], "expect": "Black Boots M-724-C1"},
  {"name": "W-TSHIRT26CEV-C8", "brand": "New Rock", "category": "tops", "subcategory": "T-Shirts", "colors": [""], "expect": "T-Shirt W-TSHIRT26CEV-C8"},
  {"name": "M-BACKBAG07-S3", "brand": "New Rock", "category": "bags", "subcategory": "Bags", "colors": ["Grey"], "expect": "Grey Bag M-BACKBAG07-S3"},
  {"name": "UTFOA30A", "brand": "New Balance", "category": "footwear", "subcategory": "Sneakers", "colors": ["black"], "expect": "Black Sneakers UTFOA30A"},
  {"name": "RC56 (URC562L1)", "brand": "New Balance", "category": "footwear", "subcategory": "Sneakers", "colors": ["black"], "expect": "Black Sneakers RC56 (URC562L1)"},
  {"name": "adidas Adistar Control 5 x Hardies 'Aurora Ruby Maroon'", "brand": "Adidas", "category": "footwear", "subcategory": "Sneakers", "colors": ["Aurora Ruby"], "expect": "Adistar Control 5 x Hardies 'Aurora Ruby Maroon'"},
  {"name": "adidas Samba OG 'Snakeskin Pack'", "brand": "Adidas", "category": "footwear", "subcategory": "Sneakers", "colors": ["Grey"], "expect": "Samba OG 'Snakeskin Pack'"},
  {"name": "Fear of God Essentials Classic Sweatshort 'Jet Black'", "brand": "Fear of God", "category": "shorts", "subcategory": "Shorts", "colors": ["Black"], "expect": "Essentials Classic Sweatshort 'Jet Black'"},
  {"name": "Nike x Off-White Fleece Hoodie 'Black'", "brand": "Nike", "category": "tops", "subcategory": "Hoodies", "colors": ["Black"], "expect": "Nike x Off-White Fleece Hoodie 'Black'"},
  {"name": "Hellstar Long Sleeve | Skeleton Graphic", "brand": "Hellstar", "category": "tops", "subcategory": "Long Sleeves", "colors": ["Black"], "expect": "Long Sleeve – Skeleton Graphic"},
  {"name": "Asics Novablast 4 GS 'Cool Grey Bright Sunstone'", "brand": "ASICS", "category": "footwear", "subcategory": "Sneakers", "colors": ["Cool Grey"], "expect": "Novablast 4 GS 'Cool Grey Bright Sunstone'"},
  {"name": "SHORT POLO DRESS WITH PLASTRON", "brand": "TOM FORD", "category": "dresses", "subcategory": "Dresses", "colors": ["ECRU"], "expect": "Short Polo Dress with Plastron"},
  {"name": "NUBUCK SLIM T REVERSIBLE BELT", "brand": "TOM FORD", "category": "accessories", "subcategory": "Belts", "colors": ["OLIVE BROWN"], "expect": "Nubuck Slim T Reversible Belt"},
  {"name": "ESSENTIAL LONGSLEEVE TEE WHITE", "brand": "COLD CULTURE", "category": "tops", "subcategory": "Long Sleeves", "colors": [""], "expect": "Essential Longsleeve Tee White"},
  {"name": "KICK MY TEETH IN, SO WHAT? T-SHIRT", "brand": "Enfants Riches Déprimés", "category": "tops", "subcategory": "T-Shirts", "colors": ["Brown"], "expect": "Kick My Teeth in, So What? T-Shirt"},
  {"name": "ROSEMARY’S DOCTOR LINED RAGLAN CREWNECK", "brand": "Enfants Riches Déprimés", "category": "tops", "subcategory": "Sweatshirts", "colors": ["Black"], "expect": "Rosemary’s Doctor Lined Raglan Crewneck"},
  {"name": "BASEBALL DOUBLE SLEEVE TEE WHITE/RED", "brand": "COLD CULTURE", "category": "tops", "subcategory": "T-Shirts", "colors": ["White"], "expect": "Baseball Double Sleeve Tee White/Red"},
  {"name": "JR FOLKS POLO WHITE", "brand": "COLD CULTURE", "category": "tops", "subcategory": "Polo Shirts", "colors": [""], "expect": "JR Folks Polo White"},
  {"name": "SHARP GRAIN DE POUDRE TAILORED STRAIGHT BOYFRIEND PANTS", "brand": "TOM FORD", "category": "bottoms", "subcategory": "Pants", "colors": ["BLACK"], "expect": "Sharp Grain de Poudre Tailored Straight Boyfriend Pants"},
  {"name": "V5C TEE WHITE", "brand": "COLD CULTURE", "category": "tops", "subcategory": "T-Shirts", "colors": [""], "expect": "V5C Tee White"},
  {"name": "Shirt", "brand": "Marni", "category": "shirts", "subcategory": "Shirts", "colors": ["blue"], "expect": "Blue Shirt"},
  {"name": "Jacket", "brand": "Marni", "category": "outerwear", "subcategory": "Jackets", "colors": ["black"], "expect": "Black Jacket"},
  {"name": "T-Shirt", "brand": "Marni", "category": "tops", "subcategory": "T-Shirts", "colors": ["white"], "expect": "White T-Shirt"},
  {"name": "Palermo", "brand": "PUMA", "category": "footwear", "subcategory": "Sneakers", "colors": ["Rose Mauve-Dark Crimson"], "expect": "Palermo Sneakers"},
  {"name": "Gel-NYC", "brand": "ASICS SportStyle", "category": "footwear", "subcategory": "Sneakers", "colors": ["beige"], "expect": "Gel-NYC Sneakers"},
  {"name": "Top", "brand": "Havaianas", "category": "footwear", "subcategory": "Sandals", "colors": ["blue"], "expect": "Top Sandals"},
  // The store's tails go (G2-98).
  {"name": "Check Trousers in Knight - Men | Burberry® Official", "brand": "Burberry", "category": "bottoms", "subcategory": "Pants", "colors": [], "expect": "Check Trousers in Knight - Men"},
  {"name": "Mini Check Cotswolds Tote in Black - Women, Leather | Burberry® Official", "brand": "Burberry", "category": "bags", "subcategory": "Bags", "colors": [], "expect": "Mini Check Cotswolds Tote in Black - Women, Leather"},
  {"name": "Check Dame Low Pumps\u200b in Archive beige - Women | Burberry® Official", "brand": "Burberry", "category": "footwear", "subcategory": "Heels", "colors": [], "expect": "Check Dame Low Pumps in Archive beige - Women"},
  {"name": "Knight Wool Jumper in Horizon blue - Men", "brand": "Burberry", "category": "knitwear", "subcategory": "Sweaters", "colors": [], "expect": "Knight Wool Jumper in Horizon blue - Men"},
  {"name": "Hellstar Ept Shirt Cream - HellStar Clothing", "brand": "Hellstar", "category": "tops", "subcategory": "T-Shirts", "colors": [], "expect": "Ept Shirt Cream"},
  {"name": "Studios Records Star Shorts By Hellstar - Black - HellStar Clothing", "brand": "Hellstar", "category": "shorts", "subcategory": "Shorts", "colors": [], "expect": "Studios Records Star Shorts By Hellstar - Black"},
  {"name": "The Iconic Oxford Shirt - All Fits", "brand": "Polo Ralph Lauren", "category": "shirts", "subcategory": "Shirts", "colors": [], "expect": "The Iconic Oxford Shirt"},
  // The size on a one-off piece goes too (G2-123, 71 Ralph Lauren rows on 12.12).
  {"name": "1998 Embroidered Sweater - Size XL", "brand": "Polo Ralph Lauren", "category": "knitwear", "subcategory": "Sweaters", "colors": [], "expect": "1998 Embroidered Sweater"},
  {"name": "1988 Hand-Knit Reindeer Sweater - Size L", "brand": "Ralph Lauren Vintage", "category": "knitwear", "subcategory": "Sweaters", "colors": [], "expect": "1988 Hand-Knit Reindeer Sweater"},
  {"name": "Cable-Knit Cashmere Sweater - Size L/XL", "brand": "Ralph Lauren", "category": "knitwear", "subcategory": "Sweaters", "colors": [], "expect": "Cable-Knit Cashmere Sweater"},
  {"name": "Plus Size Wrap Dress", "brand": "Ralph Lauren", "category": "dresses", "subcategory": "Dresses", "colors": [], "expect": "Plus Size Wrap Dress"},
  // Not the store: a material, a line or a collaboration stays (review G2-98).
  {"name": "Fleece Jacket - Polartec® 200", "brand": "Patagonia", "category": "outerwear", "subcategory": "Jackets", "colors": [], "expect": "Fleece Jacket - Polartec® 200"},
  {"name": "Shell | GORE-TEX™ Pro", "brand": "Arc'teryx", "category": "outerwear", "subcategory": "Jackets", "colors": [], "expect": "Shell – GORE-TEX™ Pro"},
  {"name": "Dunk Low - Nike SB", "brand": "Nike", "category": "footwear", "subcategory": "Sneakers", "colors": [], "expect": "Dunk Low - Nike SB"},
  {"name": "Hoodie - Nike x Stussy", "brand": "Nike", "category": "tops", "subcategory": "Hoodies", "colors": [], "expect": "Hoodie - Nike x Stussy"},
  {"name": "Logo Tee - Women", "brand": "Stussy", "category": "tops", "subcategory": "T-Shirts", "colors": [], "expect": "Logo Tee - Women"},
  {"name": "Loose Tapered Pant", "brand": "Gramicci", "category": "bottoms", "subcategory": "Pants", "colors": ["black"], "expect": "Loose Tapered Pant"},
];

for (const { expect, ...source } of CATALOGUE) {
  const got = displayProductName(source);
  check(`${source.brand} · ${source.name} → ${expect}`, got === expect, got === expect ? "" : `  (got: ${got})`);
  // Showing a shown name again changes nothing: the bag keeps names it was given.
  const again = displayProductName({ ...source, name: got });
  check(`  stable: ${expect}`, again === got, again === got ? "" : `  (got: ${again})`);
}

// ── Edges ──────────────────────────────────────────────────────────────────
check("empty name stays empty", displayProductName({ name: "  ", brand: "Nike" }) === "");
check("brand must end at a word: Nikesh keeps its name",
  displayProductName({ name: "Nikesh Shirt Dress", brand: "Nike" }) === "Nikesh Shirt Dress");
check("only a colourway after the brand → whole name",
  displayProductName({ name: "Nike 'Black'", brand: "Nike" }) === "Nike 'Black'");
check("code without a kind stays a code",
  displayProductName({ name: "M-994-C19", brand: "New Rock" }) === "M-994-C19");
check("Spanish colour glued to a word → plain colour, code kept",
  displayProductName({ name: "M-994-C19", brand: "New Rock", subcategory: "Boots", colors: ["NEGROROJOClosure"] }) === "Black Boots M-994-C19");
check("code without a plain colour → the kind and the code",
  displayProductName({ name: "M-994-C19", brand: "New Rock", subcategory: "Boots", colors: ["Zebra"] }) === "Boots M-994-C19");
check("no subcategory → the category noun",
  displayProductName({ name: "M-994-C19", brand: "New Rock", category: "footwear", colors: ["Grey"] }) === "Grey Shoes M-994-C19");
check("single capitals word is left alone", displayProductName({ name: "BAPE", brand: "A Bathing Ape" }) === "BAPE");
check("model numbers are not codes", !isArticleCode("P-6000") && !isArticleCode("Gel-NYC") && !isArticleCode("990v6"));
check("real words beside a code are a name", !isArticleCode("V5C TEE WHITE"));
check("article numbers are codes", isArticleCode("M-MILI083CCT-C122") && isArticleCode("UTFOA30A") && isArticleCode("RC56 (URC562L1)"));

// ── The import's cleaning (G2-123) ─────────────────────────────────────────
// The same three tails, cut when a product is imported, so new rows arrive
// without them. Host and brand as the import passes them.
const IMPORT = [
  ["Check Trousers in Knight - Men | Burberry® Official", "uk.burberry.com", "Burberry", "Check Trousers in Knight - Men"],
  ["Mini Check Cotswolds Tote in Black - Women, Leather | Burberry® Official", "us.burberry.com", "Burberry", "Mini Check Cotswolds Tote in Black - Women, Leather"],
  ["Hellstar Ept Shirt Cream - HellStar Clothing", "hellstar.com", "Hellstar", "Hellstar Ept Shirt Cream"],
  ["Studios Records Star Shorts By Hellstar - Black - HellStar Clothing", "www.hellstar.com", "Hellstar", "Studios Records Star Shorts By Hellstar - Black"],
  ["1998 Embroidered Sweater - Size XL", "www.ralphlauren.com", "Polo Ralph Lauren", "1998 Embroidered Sweater"],
  ["Cable-Knit Cashmere Sweater - Size L/XL", "www.ralphlauren.com", "Ralph Lauren", "Cable-Knit Cashmere Sweater"],
  // Not the store: the brand alone, a line, a word that only looks like one.
  ["Dunk Low - Nike", "www.example.com", "Nike", "Dunk Low - Nike"],
  ["Dunk Low - Nike SB", "www.example.com", "Nike", "Dunk Low - Nike SB"],
  ["Clothing Rail Tote", "hellstar.com", "Hellstar", "Clothing Rail Tote"],
  ["Plus Size Wrap Dress", "www.ralphlauren.com", "Ralph Lauren", "Plus Size Wrap Dress"],
];
for (const [raw, host, brand, expect] of IMPORT) {
  const got = tidyProductName(cleanName(raw), { host, brand });
  check(`import · ${raw} → ${expect}`, got === expect, got === expect ? "" : `  (got: ${got})`);
}

// ── The markup (G2-123) ─────────────────────────────────────────────────────
// Google reads the name from JSON-LD, not from the page: the Product and a
// look's ItemList carry the name as shown, without the store's tail.
const { productJsonLd, outfitJsonLd } = await import(path.join(ROOT, "src/lib/seo.ts"));
for (const [name, brand, expect] of [
  ["1998 Embroidered Sweater - Size XL", "Polo Ralph Lauren", "1998 Embroidered Sweater"],
  ["Multicolour Knight Cotton T-shirt in Chalk white | Burberry® Official", "Burberry", "Multicolour Knight Cotton T-shirt in Chalk white"],
  ["Hellstar Red Halloween Skeleton Airbrushed Hoodie - HellStar Clothing", "Hellstar", "Red Halloween Skeleton Airbrushed Hoodie"],
]) {
  const product = { id: "x", name, brand, category: "tops", priceMin: 100, currency: "USD", retailers: [], images: [], colors: [] };
  const ld = productJsonLd(product).name;
  check(`JSON-LD Product · ${name} → ${expect}`, ld === expect, ld === expect ? "" : `  (got: ${ld})`);
  const item = outfitJsonLd({ id: "o", items: [{ product }] }, "Look").itemListElement[0].name;
  check(`JSON-LD look ItemList · ${name} → ${expect}`, item === expect, item === expect ? "" : `  (got: ${item})`);
}

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nall checks passed");
