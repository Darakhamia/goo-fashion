import type { Product, Retailer } from "@/lib/types";
import type { CartRetailer } from "@/lib/context/cart-context";
import { isRealPrice, itemPrice, type ToUsd } from "@/lib/price";
import { fallbackToUsd } from "@/lib/currency";
import { displayProductName } from "@/lib/product-name";

/**
 * The stores a cart row offers, official first — that is the one "open all"
 * takes, and the order a chooser should read in. A store without a real price
 * (G2-98, `isRealPrice`) goes last, official or not: the buy step should not
 * open a "$0" first.
 */
export function toCartRetailers(retailers: Retailer[] | undefined, toUsd: ToUsd = fallbackToUsd): CartRetailer[] {
  if (!retailers?.length) return [];
  const real = (r: Retailer) => Number(isRealPrice(r.price, r.currency, toUsd));
  return [...retailers]
    .sort((a, b) => real(b) - real(a) || Number(b.isOfficial) - Number(a.isOfficial) || a.price - b.price)
    .map((r) => ({
      name: r.name,
      url: r.url,
      price: r.price,
      currency: r.currency,
      isOfficial: r.isOfficial,
    }));
}

/**
 * A whole product as the cart keeps it, stores included.
 *
 * The price is the one the card and the product page show (`itemPrice`, G2-82):
 * the cheapest store's own price in its own currency. An override price — a
 * colour variant's — is in the product's currency unless one is given.
 */
export function toCartItem(
  product: Product,
  overrides: Partial<{ id: string; name: string; imageUrl: string; price: number; currency: string; color: string }> = {},
  toUsd?: ToUsd,
) {
  const stores = toCartRetailers(product.retailers, toUsd ?? fallbackToUsd);
  const offer = overrides.price != null
    ? { amount: overrides.price, currency: overrides.currency ?? product.currency }
    : itemPrice(product, toUsd ?? fallbackToUsd);
  return {
    id: overrides.id ?? product.id,
    // The bag shows the name the card showed (G2-93); it has no subcategory
    // to build one from later.
    name: displayProductName({
      ...product,
      name: overrides.name ?? product.name,
      colors: overrides.color ? [overrides.color] : product.colors,
    }),
    brand: product.brand,
    imageUrl: overrides.imageUrl ?? product.imageUrl,
    price: offer.amount,
    currency: offer.currency,
    retailerUrl: stores[0]?.url ?? null,
    retailers: stores,
    color: overrides.color ?? product.colors?.[0],
  };
}
