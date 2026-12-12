import { getLatestOutfits } from "@/lib/data/db";
import type { Outfit } from "@/lib/types";
import type { FeatureId } from "@/lib/feature-pages";
import { displayProductName } from "@/lib/product-name";

/*
 * The live example on the feature pages (G2-27): a real published look with
 * its image and pieces, plus a few more look images. One read of the newest
 * looks, the same one /plans makes; the pages rebuild hourly.
 *
 * Each page picks its look by its own rule, so the example never argues with
 * the text next to it (G2-83):
 * - look-builder: the top, bottom and shoes slots are all filled;
 * - ai-stylist: every piece is shown and priced, and the question names a
 *   budget made from the look's own sum (`budget`);
 * - look-images: a look whose picture a person checked against its pieces
 *   (`CHECKED_IMAGE_LOOKS`).
 * No look fits — the page shows its static "examples appear here" card.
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
  /** For ai-stylist: the budget the question names, in `look.currency`; the look's sum is at most this. */
  budget?: number;
  look: { id: string; name: string; imageUrl: string; total: number; priceMin: number; currency: string; pieces: ExamplePiece[] } | null;
  /** Other look images, for the strip under the main one. */
  more: { id: string; name: string; imageUrl: string }[];
}

// The builder's slots and the categories each takes (src/app/builder/BuilderClient.tsx).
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
        name: displayProductName(i.product),
        brand: String(i.product.brand),
        imageUrl: i.product.imageUrl,
        price: i.product.priceMin,
        currency: i.product.currency,
        slot,
      };
    });
}

const isPicture = (url: string) => /^https?:\/\//.test(url);

/**
 * Looks whose picture shows exactly their pieces — nothing missing, nothing
 * extra — checked by eye against the product photos on 10.12.2026 (G2-83).
 * The newest one still published is the example on /look-images. To add one,
 * open the look, compare the picture with every piece, add its id here.
 */
export const CHECKED_IMAGE_LOOKS: readonly string[] = [
  "268cb86a-ba00-4163-93d9-d7a7527c23e1",
  "dba07efc-1778-4eb5-a4f4-40d2aee91178",
  "0a5c6d00-ba77-4101-b827-e60369977f47",
  "9000d642-036a-4d26-93aa-85c2f73c8117",
  "b995fc14-2238-4d7e-82eb-3a0bc0eafe3e",
];

/** The slots that make a look whole in the builder: without them it reads as half a look. */
const MAIN_SLOTS = ["top", "bottom", "shoes"];

const fillsMainSlots = (pieces: ExamplePiece[]) => MAIN_SLOTS.every((slot) => pieces.some((p) => p.slot === slot));

/** The stylist card shows four pieces at most, each with its price. */
const STYLIST_MAX_PIECES = 4;

/** A round budget the sum stays under: 475 → 500, 1 040 → 1 100. */
export function budgetFor(sum: number): number {
  const step = sum <= 1000 ? 50 : 100;
  return Math.max(step, Math.ceil(sum / step) * step);
}

const sumOf = (pieces: ExamplePiece[]) => pieces.reduce((s, p) => s + p.price, 0);

function pick(feature: FeatureId, looks: Outfit[]): { look: Outfit; pieces: ExamplePiece[] } | null {
  for (const look of looks) {
    const pieces = piecesOf(look);
    if (feature === "look-builder" && fillsMainSlots(pieces)) return { look, pieces };
    if (
      feature === "ai-stylist" &&
      look.currency === "USD" &&
      pieces.length === look.items.length &&
      pieces.length >= 3 &&
      pieces.length <= STYLIST_MAX_PIECES &&
      pieces.every((p) => p.price > 0 && p.currency === look.currency) &&
      fillsMainSlots(pieces)
    )
      return { look, pieces };
    if (feature === "look-images" && CHECKED_IMAGE_LOOKS.includes(look.id)) return { look, pieces };
  }
  return null;
}

export async function readFeatureExample(feature: FeatureId): Promise<FeatureExample> {
  try {
    const looks = await getLatestOutfits({ limit: 48 });
    const withImage = looks.filter((o) => o.imageUrl && isPicture(o.imageUrl));
    // The stylist tries looks up to $1 000 first: a modest budget reads more like a real question.
    const modest = feature === "ai-stylist" ? pick(feature, withImage.filter((o) => sumOf(piecesOf(o)) <= 1000)) : null;
    const chosen = modest ?? pick(feature, withImage);
    return {
      budget: feature === "ai-stylist" && chosen ? budgetFor(sumOf(chosen.pieces)) : undefined,
      look: chosen
        ? {
            id: chosen.look.id,
            name: chosen.look.name,
            imageUrl: chosen.look.imageUrl,
            total: chosen.look.items.length,
            priceMin: chosen.look.totalPriceMin,
            currency: chosen.look.currency,
            pieces: chosen.pieces,
          }
        : null,
      more: withImage
        .filter((o) => o.id !== chosen?.look.id)
        .slice(0, 3)
        .map((o) => ({ id: o.id, name: o.name, imageUrl: o.imageUrl })),
    };
  } catch {
    return { look: null, more: [] };
  }
}
