/**
 * A product as a catalogue list carries it: what a card, the filters and the
 * builder read, and nothing else.
 *
 * /browse, /builder and the stylist drawer each take the whole catalogue —
 * about 4,000 pieces — so that filtering and paging are instant. They took it
 * as the database holds it: every description (up to 5,000 characters), every
 * size, every photo of every colourway, the product codes and the exchange
 * rate. None of that is read by a card or a filter. The product page reads its
 * product in full on its own, so a list item only has to get there.
 *
 * Dropped, as empty values where the type requires one: description, sizes
 * (the piece's and each colourway's), gtin/mpn/sku, the store's own price and
 * its exchange rate, updatedAt. Photos are kept to the four a card cycles
 * through on hover. Everything else — price, stores, colours, styles, gender,
 * crop, backdrop, the material the builder's image prompt names — stays.
 */
import type { Outfit, Product, ProductSwatch } from "@/lib/types";

/**
 * Photos a list keeps per piece and per colourway. A card cycles through them
 * on hover, and four make that cycle; the product page has all of them. Photo
 * addresses were most of what a list carried once descriptions were gone.
 */
export const LIST_PHOTOS = 4;

const firstPhotos = (list: string[] | undefined): string[] => (list ?? []).slice(0, LIST_PHOTOS);

function listSwatch(s: ProductSwatch): ProductSwatch {
  return { ...s, images: firstPhotos(s.images), sizes: [] };
}

export function toListProduct(p: Product): Product {
  const kept: Product = {
    ...p,
    description: "",
    sizes: [],
    images: firstPhotos(p.images),
    ...(p.colorImages && {
      colorImages: Object.fromEntries(
        Object.entries(p.colorImages).map(([colour, photos]) => [colour, firstPhotos(photos)]),
      ),
    }),
    ...(p.variants && { variants: p.variants.map(listSwatch) }),
  };
  delete kept.gtin;
  delete kept.mpn;
  delete kept.sku;
  delete kept.sourcePrice;
  delete kept.sourceCurrency;
  delete kept.fxRate;
  delete kept.fxDate;
  delete kept.updatedAt;
  return kept;
}

/**
 * A piece as an outfit card carries it (G2-142). An outfit card reads far less
 * of a piece than a catalogue card: the collage takes its first photo (or the
 * first of the colour the look picked) and its name, the total adds up its
 * stores' prices, the gender filter reads its gender, and My likes adds it to
 * the bag from its stores. Photos past the first, colourways, styles, crop and
 * the rest stay on the outfit page, which reads the look in full.
 *
 * Kept: id, name, brand, category, subcategory, colors (the name is built from
 * them), imageUrl, the selected colour's first photo, retailers, priceMin,
 * priceMax, currency, gender. Everything the type requires is an empty value.
 */
function toOutfitPiece(p: Product, selectedColor: string | undefined): Product {
  const colourPhoto = selectedColor ? p.colorImages?.[selectedColor]?.[0] : undefined;
  return {
    id: p.id,
    name: p.name,
    brand: p.brand,
    category: p.category,
    ...(p.subcategory && { subcategory: p.subcategory }),
    description: "",
    imageUrl: p.imageUrl,
    images: [],
    colors: p.colors ?? [],
    ...(selectedColor && colourPhoto && { colorImages: { [selectedColor]: [colourPhoto] } }),
    sizes: [],
    material: "",
    retailers: p.retailers ?? [],
    priceMin: p.priceMin,
    priceMax: p.priceMax,
    currency: p.currency,
    isNew: false,
    isSaved: false,
    styleKeywords: [],
    ...(p.gender && { gender: p.gender }),
  };
}

/**
 * An outfit as a list carries it: what an outfit card, the outfits filters and
 * My likes read. /browse used to carry all 43 looks with every piece as a
 * catalogue list item — 383 KB of a 542 KB page, even on the pieces tab — and
 * /api/outfits sent them whole (G2-142). The outfit page reads its look in full.
 */
export function toListOutfit(o: Outfit): Outfit {
  return {
    ...o,
    description: "",
    items: o.items.map((item) => ({ ...item, product: toOutfitPiece(item.product, item.selectedColor) })),
  };
}
