/**
 * Outfit ideas by style — /outfits/streetwear, /outfits/minimal: the outfits
 * the stylists and the AI put together, grouped by the style they are filed
 * under. Outfits are what GOO has that a store
 * doesn't, and "streetwear outfit ideas" is a search people make.
 */
import { cache } from "react";
import { readAllOutfits } from "@/lib/data/db";
import { outfitStylePath } from "@/lib/landing-paths";
import { STYLE_KEYWORD_LIST, styleLabel } from "@/lib/style-keywords";
import { outfitTotalLabel } from "@/lib/seo";
import { DISPLAY_FALLBACK_RATES } from "@/lib/currency";
import { shownEnds } from "@/lib/shown-total";
import { storefrontRates } from "@/lib/server/fx";
import { LANDING_MIN_PRODUCTS, listPhrase, type LandingCopy, type LandingLink } from "@/lib/server/landing";
import type { Outfit, OutfitItem, Product, StyleKeyword } from "@/lib/types";

export interface OutfitLanding {
  style: StyleKeyword;
  /** "Streetwear". */
  label: string;
  path: string;
  /** Newest first. */
  outfits: Outfit[];
  indexable: boolean;
}

/** Every outfit, newest first — the same order on every render. */
const loadOutfits = cache(async (): Promise<Outfit[]> => {
  const { outfits, error } = await readAllOutfits();
  if (error) throw new Error(`Could not read the outfits: ${error}`);
  return [...outfits].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
});

/** Pure: the style pages a list of outfits makes, biggest first, each with at least one outfit. */
export function outfitLandingsFrom(outfits: Outfit[]): OutfitLanding[] {
  return STYLE_KEYWORD_LIST.map((style) => {
    const list = outfits.filter((o) => (o.styleKeywords ?? []).includes(style));
    return {
      style,
      label: styleLabel(style),
      path: outfitStylePath(style),
      outfits: list,
      indexable: list.length >= LANDING_MIN_PRODUCTS,
    };
  })
    .filter((l) => l.outfits.length > 0)
    .sort((a, b) => b.outfits.length - a.outfits.length);
}

export async function allOutfitLandings(): Promise<OutfitLanding[]> {
  return outfitLandingsFrom(await loadOutfits());
}

export async function outfitLanding(style: string): Promise<OutfitLanding | undefined> {
  return (await allOutfitLandings()).find((l) => l.style === style);
}

/**
 * Title, heading and opening paragraph from the outfits themselves. `rates`
 * is the table the page prints its prices with (`storefrontRates`, G2-108):
 * "complete looks from $X" is the cheapest card's total, summed the way the
 * card sums it, not the stored total of the day the look was published.
 */
export function outfitLandingCopy(page: OutfitLanding, rates: Record<string, number> = DISPLAY_FALLBACK_RATES): LandingCopy {
  const n = page.outfits.length;
  const brandCounts = new Map<string, number>();
  for (const o of page.outfits) {
    for (const brand of new Set(o.items.map((i) => i.product?.brand).filter(Boolean) as string[])) {
      brandCounts.set(brand, (brandCounts.get(brand) ?? 0) + 1);
    }
  }
  const brands = [...brandCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([b]) => b);
  const top = brands.slice(0, 3);
  // Only looks whose total is a real price (`outfitTotalLabel` is null otherwise).
  // The cheapest and dearest are picked by the very figure printed (G2-129):
  // picked by the unrounded sum, two looks a dollar apart could read
  // "from $102 to $100".
  const ends = shownEnds(page.outfits.map((o) => outfitTotalLabel(o, rates)).filter((l): l is string => l !== null));
  const low = ends?.low;
  const high = ends?.high;
  const prices =
    low && high
      ? low === high
        ? `, a complete look for ${low}`
        : `, complete looks from ${low} to ${high}`
      : "";
  const what = page.label.toLowerCase();
  return {
    title: `${page.label} Outfit Ideas`,
    heading: `${page.label} outfits`,
    intro:
      `${n} ${what} ${n === 1 ? "outfit" : "outfits"} put together from pieces you can buy` +
      `${top.length ? ` — ${listPhrase(top, brands.length > top.length ? "more" : undefined)}` : ""}${prices}.` +
      ` Open one to see every piece and its price at each store, then shop the look or rebuild it in the outfit builder.`,
  };
}

/** The other styles, as links. */
export async function otherStyles(page: OutfitLanding): Promise<LandingLink[]> {
  return (await allOutfitLandings())
    .filter((l) => l.style !== page.style)
    .map((l) => ({ name: l.label, path: l.path, count: l.outfits.length }));
}

/** `outfitLandingCopy` with the rates the page prints its prices with (G2-108). */
export async function outfitLandingPageCopy(page: OutfitLanding): Promise<LandingCopy> {
  const { rates } = await storefrontRates();
  return outfitLandingCopy(page, rates);
}

/**
 * An outfit as a style page's card gets it (G2-157): only what `OutfitCard`
 * draws. The card is a client component, so every prop is written into the
 * page a second time, as data; each look carried its pieces whole —
 * descriptions, sizes, every photo, stores' links, codes, timestamps — and
 * 28 looks made /outfits/streetwear weigh 514 KB, over half of it that data.
 *
 * Kept: the look's id, name, photo, kind and stored totals; for each piece its
 * role and prices (the card's total adds up its stores' prices, `price.ts`),
 * and — only when the look has no photo of its own and the card draws the
 * collage — its photo, the picked colour's first photo and what its name is
 * built from (`displayProductName`). Everything the type requires is an empty
 * value; no key is `undefined` (each is written out as "$undefined").
 * The title, the opening paragraph and `price-agree-check` read the full looks.
 */
export function cardOutfit(o: Outfit): Outfit {
  const collage = !o.imageUrl;
  return {
    id: o.id,
    name: o.name,
    description: "",
    imageUrl: o.imageUrl ?? "",
    items: o.items.map((item) => cardPiece(item, collage)),
    totalPriceMin: o.totalPriceMin,
    totalPriceMax: o.totalPriceMax,
    currency: o.currency,
    styleKeywords: [],
    isAIGenerated: Boolean(o.isAIGenerated),
    isSaved: false,
    seasons: [],
  };
}

function cardPiece(item: OutfitItem, collage: boolean): OutfitItem {
  const p = item.product;
  const piece: Product = {
    id: "",
    name: "",
    brand: p.brand,
    category: p.category,
    description: "",
    imageUrl: "",
    images: [],
    colors: [],
    sizes: [],
    material: "",
    retailers: (p.retailers ?? []).map((r) => ({
      name: "",
      url: "",
      price: r.price,
      currency: r.currency,
      availability: r.availability,
      isOfficial: r.isOfficial,
    })),
    priceMin: p.priceMin,
    priceMax: p.priceMax,
    currency: p.currency,
    isNew: false,
    isSaved: false,
    styleKeywords: [],
  };
  const out: OutfitItem = { product: piece, role: item.role };
  if (!collage) return out;
  const colourPhoto = item.selectedColor ? p.colorImages?.[item.selectedColor]?.[0] : undefined;
  Object.assign(piece, {
    name: p.name,
    ...(p.subcategory && { subcategory: p.subcategory }),
    imageUrl: p.imageUrl,
    // `displayProductName` reads only the first colour.
    colors: p.colors?.length ? [p.colors[0]] : [],
    ...(item.selectedColor && colourPhoto && { colorImages: { [item.selectedColor]: [colourPhoto] } }),
  });
  if (item.selectedColor && colourPhoto) out.selectedColor = item.selectedColor;
  return out;
}
