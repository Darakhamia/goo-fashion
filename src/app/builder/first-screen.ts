import type { CataloguePage, CatalogueQuery } from "@/lib/catalogue/query";

/**
 * Cards drawn at a time. The builder drew the whole filtered catalogue at once
 * — about 4,000 cards, twice over, since the phone row and the desktop grid are
 * both in the page and one is only hidden by CSS. Now each layout draws a batch
 * and the next as its end scrolls near.
 */
export const CATALOG_BATCH = 48;

/**
 * The query the builder opens with: the whole catalogue, in a "featured"
 * shuffle of its own per visit. The server answers it into the page and the
 * client starts from the same seed, so its first render is that answer.
 */
export function openingQuery(seed: number): CatalogueQuery {
  return { surface: "builder", seed };
}

/** The server's answer to `openingQuery`, written into the page. */
export interface BuilderInitial {
  seed: number;
  page?: CataloguePage;
}
