/**
 * Brand names merged into another (G2-77): the spelling or department a store
 * or an old import left in `brands` and on products, and the brand it is.
 *
 * Three readers, one list:
 *   - migration 047_merge_duplicate_brands.sql moved the products and removed
 *     the rows once (its list is this one, copied — SQL cannot import it);
 *   - next.config.ts answers a merged brand's old page with a 301 to the
 *     brand's (`brandRedirects`), so links and search results keep working;
 *   - the import files a page that still says the old name under the brand
 *     (`mergedBrand`, called from `decideBrand`).
 *
 * Plain data, no imports: next.config.ts loads this file before the app's
 * path aliases exist. Add a pair here and in a new migration together.
 */

/** Old name → the brand's name as the Brands list spells it. */
export const MERGED_BRANDS: Record<string, string> = {
  // One brand, another spelling: case, dots, spaces, "&".
  "'47": "47",
  "AMBUSH": "Ambush",
  "Anine Bing": "ANINE BING",
  "Arcina Ori": "ARCINA ORI",
  "Auto": "AUTO",
  "Charles Jeffrey Loverboy": "Charles Jeffrey LOVERBOY",
  "Coor": "COOR",
  "C. P. Company": "C.P. Company",
  "Ducie": "ducie",
  "House of Errors": "HOUSE OF ERRORS",
  "_J.L.-A.L_": "_J.L-A.L_",
  "J. W. Anderson": "JW Anderson",
  "J.W. Anderson": "JW Anderson",
  "Less": "LESS",
  "Maison Mihara Yasuhiro": "Maison MIHARA YASUHIRO",
  "Moos Studio": "MOOS STUDIO",
  "Rag & Bone": "rag & bone",
  "Sacai": "sacai",
  "SIR": "SIR.",
  "Skims": "SKIMS",
  "S Max Mara": "'S Max Mara",
  "Super Yaya": "SUPER YAYA",
  "Undercover": "UNDERCOVER",
  "Vaquera": "VAQUERA",
  "Yume Yume": "YUME YUME",
  "Zadig & Voltaire": "Zadig&Voltaire",
  // A store's department, the name said twice, or a company suffix.
  "Hoodrich Womens": "Hoodrich",
  "Hoodrich Accessories": "Hoodrich",
  "TOM FORD TOM FORD": "TOM FORD",
  "KEEN FOOTWEAR": "KEEN",
  "CASABLANCA KIDS": "Casablanca",
  "Casablanca Kids": "Casablanca",
  "Karl Lagerfeld Kids": "Karl Lagerfeld",
  "Kenzo Kids": "Kenzo",
  "Marc Jacobs Kids": "Marc Jacobs",
  "Marni Kids": "Marni",
  "Moon Boot Kids": "Moon Boot",
  "New Balance Kids": "New Balance",
  "Zadig & Voltaire Kids": "Zadig&Voltaire",
  "Balenciaga Eyewear": "Balenciaga",
  "Gucci Eyewear": "Gucci",
  "Miu Miu Eyewear": "Miu Miu",
  "Hellstar Studios": "Hellstar",
  "Mowalola ltd": "MOWALOLA",
  "Search Timberland": "Timberland",
  // One house under its old and its new name.
  "Ami": "AMI Paris",
  "Ami Alexandre Mattiussi": "AMI Paris",
  "Christian Dior": "Dior",
  "McQueen": "Alexander McQueen",
  "Paco Rabanne": "Rabanne",
  "Kurt Geiger": "Kurt Geiger London",
};

/** Case and spacing folded, so "TOM FORD  TOM FORD" finds its pair. */
function fold(value: string): string {
  return (value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

const BY_FOLD = new Map(Object.entries(MERGED_BRANDS).map(([from, to]) => [fold(from), to]));

/** The brand a merged name went into; the name itself when it was not merged. */
export function mergedBrand(name: string): string {
  return BY_FOLD.get(fold(name)) ?? name;
}

/** A name as /brands/ spells it — the same rule as `landingSlug` in landing-paths.ts. */
function slug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Old brand page → the brand's page, for every merged name whose address
 * differs ("Hoodrich Womens" had /brands/hoodrich-womens; "AMBUSH" shared
 * /brands/ambush with "Ambush" and needs none). A brand's subcategory pages
 * move with it.
 */
export function brandRedirects(): { source: string; destination: string; statusCode: 301 }[] {
  const out = new Map<string, string>();
  for (const [from, to] of Object.entries(MERGED_BRANDS)) {
    const a = slug(from);
    const b = slug(to);
    if (a && b && a !== b) out.set(a, b);
  }
  return [...out.entries()].flatMap(([a, b]) => [
    { source: `/brands/${a}`, destination: `/brands/${b}`, statusCode: 301 as const },
    { source: `/brands/${a}/:sub`, destination: `/brands/${b}/:sub`, statusCode: 301 as const },
  ]);
}
