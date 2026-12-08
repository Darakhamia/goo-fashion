/**
 * The brand a store's page means, where the page says it badly or not at all.
 *
 * Two rules, both from the G2-36 sample (07.12), where brand was a third of
 * the hand fixes:
 *
 *   1. A Shopify store's `vendor` is often a department, not a brand:
 *      "Hoodrich Womens", "Hoodrich Accessories". A reseller files a maker's
 *      line as the brand: "adidas Originals". The words after the maker are
 *      cut, so the card lands under the brand the catalogue already uses.
 *   2. A brand's own store may leave the brand out of its data entirely
 *      (tomfordfashion.com has no brand in JSON-LD or meta). For such stores
 *      the brand is known from the address, listed in `OWN_STORES`.
 *
 * Pure: no database. The import's `decideBrand` still runs after this and puts
 * the result in the catalogue's spelling ("adidas" → "Adidas").
 */

/**
 * Words after a maker's name that name a department or a line, not a brand.
 * Only cut from the END, and only while a real name is left in front.
 */
const LINE_WORDS = new Set([
  "women", "womens", "woman", "mens", "men", "man", "kids", "junior", "unisex",
  "accessories", "footwear", "apparel", "clothing", "eyewear",
  "originals", "performance", "sportswear", "consortium",
]);

/** "Hoodrich Womens" → "Hoodrich", "adidas Originals" → "adidas"; anything else as given. */
export function withoutLineWords(brand: string): string {
  const words = (brand ?? "").replace(/\s+/g, " ").trim().split(" ");
  while (words.length > 1) {
    const last = words[words.length - 1].toLowerCase().replace(/['’]/g, "");
    if (!LINE_WORDS.has(last)) break;
    const rest = words.slice(0, -1).join(" ");
    // A maker's name has letters to it: "A Men" is not cut down to "A".
    if (rest.replace(/[^\p{L}\p{N}]/gu, "").length < 3) break;
    words.pop();
  }
  return words.join(" ");
}

/**
 * Brands' own stores whose pages carry no brand. Host without "www.", any
 * subdomain matches. Add a store here when its cards keep arriving brandless.
 */
const OWN_STORES: Record<string, string> = {
  "tomfordfashion.com": "TOM FORD",
};

/** The brand a brand's own store sells, or undefined for any other store. */
export function ownStoreBrand(sourceUrl: string): string | undefined {
  let host = "";
  try {
    host = new URL(sourceUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return undefined;
  }
  for (const [domain, brand] of Object.entries(OWN_STORES)) {
    if (host === domain || host.endsWith(`.${domain}`)) return brand;
  }
  return undefined;
}

/** The brand to file a parsed page under: the page's, tidied, or the own store's. */
export function storeBrand(stated: string, sourceUrl: string): string {
  const tidy = withoutLineWords(stated);
  return tidy || ownStoreBrand(sourceUrl) || "";
}
