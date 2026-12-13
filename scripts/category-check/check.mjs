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

// G2-125: a category page (/c/…) and its "See all" catalogue list the same
// pieces. The pages follow answersToSubcategories (lib/categories); the
// catalogue's own filter is inCategory (lib/catalogue/query). Both are run here
// on every group and subcategory of the built-in tree, over pieces of every
// kind: filed under a label, filed under none, filed under another value's label.
{
  const { DEFAULT_CATEGORY_GROUPS: tree, answersToSubcategories } = await import(path.join(ROOT, "src/lib/categories.ts"));
  const { runQuery, searchIndex } = await import(path.join(ROOT, "src/lib/catalogue/query.ts"));
  const values = [...new Set(tree.flatMap((g) => g.items.map((i) => i.value)))];
  const labels = tree.flatMap((g) => g.items.map((i) => i.label));
  const pieces = [];
  for (const category of values) {
    for (const subcategory of [undefined, "", ...labels]) {
      pieces.push({
        id: `p${pieces.length}`, name: "Piece", brand: "Brand", category, subcategory,
        imageUrl: "https://example.com/a.jpg", images: [], colors: [], sizes: [], retailers: [],
        priceMin: 10, priceMax: 10, currency: "USD", gender: "unisex",
      });
    }
  }
  const index = searchIndex(pieces);
  const picks = [
    ...tree.map((g) => ({ name: `group ${g.id}`, labels: g.items.map((i) => i.label) })),
    ...labels.map((l) => ({ name: `subcategory ${l}`, labels: [l] })),
  ];
  let differ = 0;
  for (const pick of picks) {
    const shown = new Set(runQuery(pieces, index, { surface: "browse", subcategories: pick.labels }, tree).map((i) => i.product.id));
    const counted = pieces.filter((p) => answersToSubcategories(p.category, p.subcategory, pick.labels, tree));
    const same = counted.length === shown.size && counted.every((p) => shown.has(p.id));
    if (!same) {
      differ++;
      check(`${pick.name}: page and catalogue list the same pieces`, false, ` (page ${counted.length}, catalogue ${shown.size})`);
    }
  }
  check(`G2-125: ${picks.length} category and subcategory picks — page and catalogue list the same pieces`, differ === 0);
}

// G2-125: a page's numbers when the grid hides pieces (no photo). The database
// pages through every row, the hidden too, so the pages follow the rows and
// the count the cards: 97 rows with one hidden on page 1 — two pages (95 + 1
// cards), the last piece on /page/2, and "96 pieces".
{
  const { landingNumbers } = await import(path.join(ROOT, "src/lib/landing-numbers.ts"));
  const PER = 96;
  for (const [rows, hiddenAt] of [[97, [0]], [96, [5]], [193, [0, 100, 192]], [10, []], [1, [0]]]) {
    const { count, pages } = landingNumbers(rows, hiddenAt.length, PER);
    const shown = [];
    for (let n = 1; n <= pages; n++) {
      for (let i = (n - 1) * PER; i < Math.min(rows, n * PER); i++) if (!hiddenAt.includes(i)) shown.push(i);
    }
    // Every card the database has is on some page, and the count is the cards.
    const ok = shown.length === count && count === rows - hiddenAt.length;
    check(`${rows} rows, ${hiddenAt.length} hidden → ${count} pieces on ${pages} page(s), every card on a page`, ok, ok ? "" : ` (cards on pages ${shown.length})`);
  }
}

// G2-150: every group and subcategory has a Ukrainian name. The tree is edited
// in the admin, so a new label shows in English on /uk pages until it is added
// to catalog-uk.ts. Checked: the built-in tree, the live tree as it was on prod
// (13.12.2026), and — with --base=URL — the tree that site serves now.
{
  const { DEFAULT_CATEGORY_GROUPS: tree } = await import(path.join(ROOT, "src/lib/categories.ts"));
  const { hasUkCategory } = await import(path.join(ROOT, "src/lib/i18n/catalog-uk.ts"));
  const LIVE_2026_12_13 = [
    "Outerwear", "Jackets", "Coats", "Parkas", "Vests", "Bomber Jackets", "Raincoats", "Blazers", "Track Jackets", "Fleeces", "Puffers",
    "Tops", "T-Shirts", "Hoodies", "Shirts", "Knitwear", "Sweatshirts", "Polo Shirts", "Long Sleeves", "Tank-Tops", "Blouses", "Corsets", "Bralettes",
    "Bottoms", "Pants", "Jeans", "Shorts", "Skirts",
    "Dresses", "Jumpsuits",
    "Footwear", "Sneakers", "Sandals", "Boots", "Flip-Flops", "Shoes", "Clogs",
    "Accessories", "Bags", "Hats", "Belts", "Sunglasses", "Watches", "Scarf/Shawl", "Neckwear",
    "Other", "Suits",
  ];
  const labelsOf = (groups) => groups.flatMap((g) => [g.label, ...g.items.map((i) => i.label)]);
  const sources = [["built-in tree", labelsOf(tree)], ["prod tree 13.12", LIVE_2026_12_13]];
  const base = process.argv.find((a) => a.startsWith("--base="))?.slice(7).replace(/\/$/, "");
  if (base) {
    try {
      const res = await fetch(`${base}/api/categories`);
      const { groups } = await res.json();
      sources.push([`live tree ${base}`, labelsOf(groups)]);
    } catch (e) {
      check(`live tree ${base}/api/categories read`, false, ` (${e.message})`);
    }
  }
  for (const [name, labels] of sources) {
    const missing = [...new Set(labels)].filter((l) => !hasUkCategory(l));
    check(`G2-150: ${name} — every label has a Ukrainian name`, missing.length === 0,
      missing.length ? ` (missing in src/lib/i18n/catalog-uk.ts: ${missing.join(", ")})` : "");
  }
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
