/**
 * Which builder slot takes a piece, by its category (G2-149). The groups are
 * the builder's own (`SLOTS` in src/app/builder/BuilderClient.tsx): change one,
 * change both. The two accessory slots take accessories, bags and swimwear.
 */
export const BUILDER_SLOT_CATEGORIES = {
  outerwear: ["outerwear", "blazers"],
  top: ["tops", "shirts", "knitwear"],
  bottom: ["bottoms", "jeans", "shorts", "skirts", "dresses", "jumpsuits"],
  shoes: ["footwear"],
  accessories: ["accessories", "bags", "swimwear"],
  accessories2: ["accessories", "bags", "swimwear"],
} as const satisfies Record<string, readonly string[]>;

export type BuilderSlot = keyof typeof BUILDER_SLOT_CATEGORIES;

/**
 * The pieces a look opens in the builder with, each with its slot: every piece
 * goes to the first free slot its category fits, in the order given. A piece
 * no slot takes, or one whose slots are already filled (a second pair of
 * shoes, a third bag), is left out.
 */
export function builderSlots<T extends { category: string }>(pieces: T[]): { slot: BuilderSlot; piece: T }[] {
  const taken = new Set<BuilderSlot>();
  const out: { slot: BuilderSlot; piece: T }[] = [];
  for (const piece of pieces) {
    const slot = (Object.keys(BUILDER_SLOT_CATEGORIES) as BuilderSlot[]).find(
      (s) => !taken.has(s) && (BUILDER_SLOT_CATEGORIES[s] as readonly string[]).includes(piece.category),
    );
    if (!slot) continue;
    taken.add(slot);
    out.push({ slot, piece });
  }
  return out;
}
