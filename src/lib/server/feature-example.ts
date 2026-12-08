import { getLatestOutfits } from "@/lib/data/db";
import type { Outfit } from "@/lib/types";

/*
 * The live example on the feature pages (G2-27): a real published look with
 * its image and pieces, plus a few more look images. One read of the newest
 * looks, the same one /plans makes; the pages rebuild hourly.
 */

export interface ExamplePiece {
  id: string;
  name: string;
  brand: string;
  imageUrl: string;
  price: number;
  currency: string;
  /** Builder slot the piece goes in, e.g. "top" — the same ids as /builder?top=… */
  slot: string | null;
}

export interface FeatureExample {
  look: { id: string; name: string; imageUrl: string; total: number; priceMin: number; currency: string; pieces: ExamplePiece[] } | null;
  /** Other look images, for the strip under the main one. */
  more: { id: string; name: string; imageUrl: string }[];
}

// The builder's slots and the categories each takes (src/app/builder/page.tsx).
const SLOTS: [string, string[]][] = [
  ["outerwear", ["outerwear", "blazers"]],
  ["top", ["tops", "shirts", "knitwear"]],
  ["bottom", ["bottoms", "jeans", "shorts", "skirts", "dresses", "jumpsuits"]],
  ["shoes", ["footwear"]],
  ["accessories", ["accessories", "bags", "swimwear"]],
  ["accessories2", ["accessories", "bags", "swimwear"]],
];

function piecesOf(look: Outfit): ExamplePiece[] {
  const taken = new Set<string>();
  return look.items
    .filter((i) => i.product.imageUrl)
    .map((i) => {
      const slot = SLOTS.find(([id, cats]) => !taken.has(id) && cats.includes(i.product.category))?.[0] ?? null;
      if (slot) taken.add(slot);
      return {
        id: i.product.id,
        name: i.product.name,
        brand: String(i.product.brand),
        imageUrl: i.product.imageUrl,
        price: i.product.priceMin,
        currency: i.product.currency,
        slot,
      };
    });
}

const isPicture = (url: string) => /^https?:\/\//.test(url);

export async function readFeatureExample(): Promise<FeatureExample> {
  try {
    const looks = await getLatestOutfits({ limit: 24 });
    const withImage = looks.filter((o) => o.imageUrl && isPicture(o.imageUrl));
    const main = withImage.find((o) => o.items.length >= 3) ?? withImage[0] ?? null;
    return {
      look: main
        ? {
            id: main.id,
            name: main.name,
            imageUrl: main.imageUrl,
            total: main.items.length,
            priceMin: main.totalPriceMin,
            currency: main.currency,
            pieces: piecesOf(main),
          }
        : null,
      more: withImage
        .filter((o) => o.id !== main?.id)
        .slice(0, 3)
        .map((o) => ({ id: o.id, name: o.name, imageUrl: o.imageUrl })),
    };
  } catch {
    return { look: null, more: [] };
  }
}
