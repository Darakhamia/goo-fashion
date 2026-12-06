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
 * To add articles, add lines at the end. Do not reorder or change the slug of a line that already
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
  // ── Added 06.12 (third step): 3 articles a week. Winter first, then spring. ──
  { slug: "new-rock-boots-guide", topic: "New Rock boots: which pair to choose and how to wear platform boots with streetwear", keyword: "new rock boots", category: "Brands", brand: "New Rock" },
  { slug: "winter-coat-outfits", topic: "Winter coat outfits: what to wear with a long coat or a parka", keyword: "winter coat outfit", category: "Style Guide", categories: ["outerwear"], words: ["coat", "parka"] },
  { slug: "cold-culture-hoodies-and-tees", topic: "Cold Culture hoodies and tees: the graphics, the fits and what to pair them with", keyword: "cold culture hoodie", category: "Brands", brand: "Cold Culture", categories: ["tops"] },
  { slug: "sweater-outfits-for-winter", topic: "Sweater outfits for winter: knits with jeans, trousers and over a shirt", keyword: "sweater outfits", category: "Style Guide", categories: ["knitwear"] },
  { slug: "hellstar-clothing-guide", topic: "Hellstar: the pieces people look for and how to wear them", keyword: "hellstar clothing", category: "Brands", brand: "Hellstar" },
  { slug: "winter-boots-outfits", topic: "Winter boots outfits: which trousers and jeans go with heavy boots", keyword: "winter boots outfit", category: "Style Guide", categories: ["footwear"], words: ["boot"] },
  { slug: "carhartt-wip-guide", topic: "Carhartt WIP: workwear pieces that fit a streetwear wardrobe", keyword: "carhartt wip", category: "Brands", brand: "Carhartt WIP" },
  { slug: "winter-hats-and-scarves", topic: "Hats and scarves for winter: finishing a cold-weather outfit", keyword: "winter hats and scarves", category: "Style Guide", categories: ["accessories"], words: ["hat", "beanie", "cap", "scarf", "shawl"] },
  { slug: "purple-brand-jeans-guide", topic: "Purple Brand jeans: washes, fits and what to wear with them", keyword: "purple brand jeans", category: "Brands", brand: "Purple Brand", categories: ["jeans"] },
  { slug: "cargo-pants-outfits", topic: "Cargo pants outfits: tops and shoes that balance a wide trouser", keyword: "cargo pants outfit", category: "Style Guide", categories: ["bottoms"], words: ["cargo"] },
  { slug: "fear-of-god-essentials-guide", topic: "Fear of God Essentials: the basics worth owning and how to wear them", keyword: "fear of god essentials", category: "Brands", brand: "Fear Of God Essentials" },
  { slug: "bomber-jacket-outfits", topic: "Bomber jacket outfits: easy combinations for the cold months", keyword: "bomber jacket outfit", category: "Style Guide", categories: ["outerwear"], words: ["bomber"] },
  { slug: "bape-guide", topic: "BAPE: the camo, the hoodies and how to wear them today", keyword: "bape", category: "Brands", brand: "BAPE" },
  { slug: "streetwear-essentials", topic: "Streetwear essentials: the pieces a wardrobe is built on", keyword: "streetwear essentials", category: "Smart Shopping", categories: ["tops", "bottoms", "jeans", "footwear", "outerwear"] },
  { slug: "hoodrich-hoodies-guide", topic: "Hoodrich hoodies: the styles and how to wear them in winter", keyword: "hoodrich hoodie", category: "Style Guide", brand: "Hoodrich", words: ["hoodie", "hooded", "zip"] },
  { slug: "track-jacket-outfits", topic: "Track jacket outfits: wearing a track top outside sport", keyword: "track jacket outfit", category: "Style Guide", categories: ["outerwear", "tops"], words: ["track"] },
  { slug: "adidas-sneakers-outfits", topic: "Adidas sneakers: which pairs go with which streetwear outfits", keyword: "adidas sneakers outfit", category: "Brands", brand: "Adidas", categories: ["footwear"] },
  { slug: "leather-jacket-outfits", topic: "Leather jacket outfits: from hoodies to knitwear underneath", keyword: "leather jacket outfit", category: "Style Guide", categories: ["outerwear"], words: ["leather"] },
  { slug: "spring-streetwear-outfits", topic: "Spring streetwear outfits: lighter layers for changing weather", keyword: "spring streetwear outfits", category: "Trends", categories: ["tops", "shirts", "bottoms", "jeans", "footwear", "outerwear"] },
  { slug: "scuffers-brand-guide", topic: "Scuffers: the Madrid label's key pieces and how to wear them", keyword: "scuffers", category: "Brands", brand: "Scuffers" },
  { slug: "graphic-tee-outfits", topic: "Graphic tee outfits: making a printed T-shirt the centre of a look", keyword: "graphic tee outfit", category: "Style Guide", categories: ["tops"], words: ["t-shirt", "tee"] },
  { slug: "amiri-guide", topic: "Amiri: the jeans, the sneakers and how to wear them", keyword: "amiri", category: "Brands", brand: "Amiri" },
  { slug: "spring-jacket-outfits", topic: "Spring jacket outfits: light jackets to wear when the coat comes off", keyword: "spring jacket outfit", category: "Style Guide", categories: ["outerwear"], words: ["trucker", "denim jacket", "overshirt", "windbreaker", "coach", "harrington", "corduroy", "baseball", "varsity", "lightweight"] },
  { slug: "nike-sneakers-outfits", topic: "Nike sneakers: which pairs carry which streetwear looks", keyword: "nike sneakers outfit", category: "Brands", brand: "Nike", categories: ["footwear"] },
  { slug: "streetwear-shorts-outfits", topic: "Streetwear shorts outfits: lengths, tops and shoes for warm days", keyword: "streetwear shorts outfit", category: "Style Guide", categories: ["shorts"] },
  { slug: "godspeed-clothing-guide", topic: "Godspeed: the pieces worth knowing and how to wear them", keyword: "godspeed clothing", category: "Brands", brand: "Godspeed" },
  { slug: "how-to-wear-a-cap", topic: "How to wear a cap with streetwear: shapes, colours and outfits", keyword: "how to wear a cap", category: "Style Guide", categories: ["accessories"], words: ["cap", "hat"] },
  { slug: "denim-tears-guide", topic: "Denim Tears: the cotton wreath and the pieces people look for", keyword: "denim tears", category: "Brands", brand: "Denim Tears" },
  { slug: "polo-shirt-outfits", topic: "Polo shirt outfits: a polo in a streetwear look", keyword: "polo shirt outfit", category: "Style Guide", categories: ["tops"], words: ["polo shirt"] },
  { slug: "racer-worldwide-guide", topic: "Racer Worldwide: the pieces and how to wear them", keyword: "racer worldwide", category: "Brands", brand: "Racer Worldwide" },
  { slug: "sunglasses-with-streetwear", topic: "Sunglasses with streetwear: frames that suit which looks", keyword: "sunglasses streetwear", category: "Style Guide", categories: ["accessories"], words: ["sunglass"] },
  { slug: "chrome-hearts-guide", topic: "Chrome Hearts: what the brand makes and how to wear it", keyword: "chrome hearts", category: "Brands", brand: "Chrome Hearts" },
  { slug: "wide-leg-pants-outfits", topic: "Wide-leg pants outfits: proportions that work with a loose trouser", keyword: "wide leg pants outfit", category: "Style Guide", categories: ["bottoms", "jeans"], words: ["wide", "baggy", "loose", "relaxed"] },
];
