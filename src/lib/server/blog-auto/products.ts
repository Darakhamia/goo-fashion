/**
 * Which catalogue products an automatic article may link to (G2-29).
 *
 * Only a product a reader can actually buy: at least one store link that is a
 * real http(s) address, a price above zero, and not sold out. The price the
 * article may quote is the one the product page shows (`displayedPriceLabel`),
 * from the cheapest such store.
 */
import { landingSlug } from "@/lib/landing-paths";
import { displayedPriceLabel } from "@/lib/seo";
import type { Product, Retailer } from "@/lib/types";
import type { BlogTopic } from "./topics";

/** An article needs at least this many products to link; fewer and the topic waits. */
export const MIN_PRODUCTS = 3;
/** At most this many go to the writer: enough to choose 3–6 from, short enough to read. */
export const MAX_CANDIDATES = 12;

export interface ArticleProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  /** The product page on our site: /product/<id>. */
  path: string;
  /** As the product page prints it: "$250". */
  priceLabel: string;
  /** The store the price is from. */
  store: string;
  imageUrl: string;
}

function liveRetailer(p: Product): Retailer | null {
  const live = (p.retailers ?? []).filter(
    (r) => /^https?:\/\//i.test(r.url ?? "") && Number(r.price) > 0 && r.availability !== "sold out",
  );
  if (!live.length) return null;
  return live.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
}

function matchesTopic(p: Product, t: BlogTopic): boolean {
  if (t.brand && landingSlug(p.brand ?? "") !== landingSlug(t.brand)) return false;
  if (t.categories?.length && !t.categories.includes(p.category)) return false;
  if (t.words?.length) {
    const text = `${p.name} ${p.subcategory ?? ""}`.toLowerCase();
    if (!t.words.some((w) => text.includes(w.toLowerCase()))) return false;
  }
  return true;
}

/**
 * Up to MAX_CANDIDATES products for a topic, newest first, taken in turn from
 * each catalogue category so an outfit article gets tops, bottoms and shoes
 * rather than twelve hoodies.
 */
export function pickProducts(topic: BlogTopic, catalogue: Product[]): ArticleProduct[] {
  const byCategory = new Map<string, ArticleProduct[]>();
  const sorted = [...catalogue].sort(
    (a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.id.localeCompare(b.id),
  );
  for (const p of sorted) {
    if (!matchesTopic(p, topic)) continue;
    const r = liveRetailer(p);
    if (!r) continue;
    const item: ArticleProduct = {
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.category,
      path: `/product/${p.id}`,
      priceLabel: displayedPriceLabel(Number(r.price), r.currency ?? p.currency),
      store: r.name,
      imageUrl: p.imageUrl || p.images?.[0] || "",
    };
    const list = byCategory.get(p.category) ?? [];
    list.push(item);
    byCategory.set(p.category, list);
  }

  const lists = [...byCategory.values()];
  const out: ArticleProduct[] = [];
  for (let i = 0; out.length < MAX_CANDIDATES; i++) {
    let added = false;
    for (const list of lists) {
      if (list[i] && out.length < MAX_CANDIDATES) {
        out.push(list[i]);
        added = true;
      }
    }
    if (!added) break;
  }
  return out;
}
