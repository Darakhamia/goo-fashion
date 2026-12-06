/**
 * The plan of automatic Journal articles (G2-29): one line per article, taken
 * in order. The cron writes the first one that has no post yet and enough live
 * products to link to.
 *
 * Topics come from the December search report (docs/SEARCH_REPORT_2026-12.md):
 * the brands people find us by — Scuffers, Hoodrich, Cold Culture, Vincent
 * Boulevard — the general style queries we barely show up for ("streetwear
 * outfits"), and the season.
 *
 * A line:
 * - slug — the article's address, /blog/<slug>. Fixed here so a topic is
 *   written once: a post with this slug, published or not, marks it done.
 * - topic — what the article is about, as told to the writer.
 * - keyword — the main search query; it goes into the title.
 * - category — the Journal category (src/lib/blog-categories.ts, editorial).
 * - brand / categories / words — which catalogue products the article may link
 *   to. All the given ones must hold; `words` matches the product name or
 *   subcategory, any one of them.
 *
 * To add articles, add lines. Do not change the slug of a line that already
 * has a post: the topic would be written a second time.
 */

export interface BlogTopic {
  slug: string;
  topic: string;
  keyword: string;
  category: "Trends" | "Style Guide" | "Brands" | "Smart Shopping";
  brand?: string;
  categories?: string[];
  words?: string[];
}

// prettier-ignore
export const BLOG_TOPICS: readonly BlogTopic[] = [
  { slug: "how-to-style-a-scuffers-zip-hoodie", topic: "How to style a Scuffers zip hoodie, from casual to layered winter looks", keyword: "scuffers zip hoodie", category: "Style Guide", brand: "Scuffers" },
  { slug: "winter-streetwear-outfits", topic: "Streetwear outfits for winter: warm layers that keep the silhouette", keyword: "winter streetwear outfits", category: "Style Guide", categories: ["outerwear", "tops", "knitwear", "bottoms", "jeans", "footwear"] },
  { slug: "hoodrich-what-to-buy-and-how-to-wear-it", topic: "Hoodrich: which pieces to buy first and how to wear them", keyword: "hoodrich", category: "Brands", brand: "Hoodrich" },
  { slug: "vincent-boulevard-sunglasses-guide", topic: "Vincent Boulevard sunglasses: choosing a pair and wearing it with streetwear", keyword: "vincent boulevard sunglasses", category: "Brands", brand: "Vincent Boulevard" },
  { slug: "streetwear-outfits-that-work", topic: "Streetwear outfits that work: simple combinations of tops, bottoms and sneakers", keyword: "streetwear outfits", category: "Style Guide", categories: ["tops", "bottoms", "jeans", "footwear", "outerwear"] },
  { slug: "cold-culture-pieces-worth-knowing", topic: "Cold Culture: the pieces worth knowing and how to wear them", keyword: "cold culture", category: "Brands", brand: "Cold Culture" },
  { slug: "how-to-wear-hoodrich-jeans", topic: "How to wear Hoodrich jeans: fits, tops and shoes that go with them", keyword: "hoodrich jeans", category: "Style Guide", brand: "Hoodrich" },
  { slug: "puffer-jacket-outfits", topic: "Puffer jacket outfits: what to wear under and with a puffer", keyword: "puffer jacket outfit", category: "Style Guide", categories: ["outerwear"], words: ["puffer", "down", "padded", "quilted"] },
  { slug: "baggy-jeans-outfits", topic: "How to wear baggy jeans without losing the shape", keyword: "baggy jeans outfit", category: "Style Guide", categories: ["jeans"] },
  { slug: "hoodie-outfit-ideas", topic: "Hoodie outfit ideas: five ways to wear a hoodie beyond the gym", keyword: "hoodie outfit ideas", category: "Style Guide", words: ["hoodie", "hooded", "zip"] },
  { slug: "sneakers-for-streetwear-outfits", topic: "Sneakers for streetwear outfits: which pairs carry which looks", keyword: "streetwear sneakers", category: "Style Guide", categories: ["footwear"], words: ["sneaker", "trainer", "runner", "low", "high"] },
  { slug: "how-to-layer-streetwear", topic: "How to layer streetwear in cold weather: hoodie, knit, jacket", keyword: "how to layer streetwear", category: "Style Guide", categories: ["outerwear", "tops", "knitwear"] },
];
