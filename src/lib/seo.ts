/**
 * Server-safe SEO helpers: canonical URL, meta-price formatting, and
 * structured-data (JSON-LD) builders. No "use client" — safe to import
 * from server components, generateMetadata, sitemap, etc.
 */
import type { Metadata } from "next";
import type { Outfit, Product } from "@/lib/types";
import { CURRENCIES, DISPLAY_FALLBACK_RATES, applyFormat, currencyInfo, fallbackToUsd, ratesToUsd, withCurrencySymbol } from "@/lib/currency";
import { seasonsPhrase } from "@/lib/seasons";
import { displayProductName } from "@/lib/product-name";
import { isRealPrice, itemPrice, totalUsdRange } from "@/lib/price";
import { shownTotal } from "@/lib/shown-total";
import { styleLabel } from "@/lib/style-keywords";
import { shownColourName } from "@/lib/colour-name";

/** Canonical site origin — always the non-www apex domain. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://goo-fashion.com").replace(/\/$/, "");

/**
 * The brand as search results and link cards show it. "GOO" alone is a common
 * word that other sites own in search; "GOO Fashion" matches the domain and the
 * legal pages.
 */
export const SITE_NAME = "GOO Fashion";

/**
 * Build an absolute, canonical (non-www) URL for a given path. The homepage is
 * the bare origin, `https://goo-fashion.com`, with no trailing slash: that is
 * how Next.js writes its canonical, so the sitemap and the JSON-LD say it the
 * same way (G2-167).
 */
export function absoluteUrl(path = "/"): string {
  if (path === "" || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

// ── Page metadata ───────────────────────────────────────────────────────────

/** What the root layout's title template appends. */
const TITLE_SUFFIX = ` | ${SITE_NAME}`;
/** About what a results page shows of a title before cutting it. */
const TITLE_MAX = 60;
/**
 * The longest a whole `<title>` may be (G2-131). A title that only fits
 * without the suffix goes without it; the page's own words are cut first
 * (`landingTitle`), the suffix after.
 */
export const PAGE_TITLE_MAX = 65;
/** Under this a whole `<title>` says too little to tell the page apart in results (G2-131). */
export const PAGE_TITLE_MIN = 30;

/**
 * A data-driven title (a product's or an outfit's name) as page metadata: with
 * the brand suffix when that still fits in a search result, on its own when
 * the suffix would only push the end of the name out of sight.
 */
export function fittedTitle(title: string): Metadata["title"] {
  return title.length + TITLE_SUFFIX.length <= TITLE_MAX ? title : { absolute: title };
}

/** A title as the browser tab and the results page show it: with the suffix when `fittedTitle` keeps it. */
export function shownTitleLength(title: string): number {
  const withSuffix = title.length + TITLE_SUFFIX.length;
  return withSuffix <= TITLE_MAX ? withSuffix : title.length;
}

/**
 * The title of a brand or category page, 30–65 characters as shown (G2-131).
 * `options` go from the fullest ("Jeans from A, B & C") to the shortest
 * ("Jeans from A"); `more` are true facts to add to a title that is too short
 * ("for Women", "Compare Prices"). One rule for every page: the fullest option
 * that keeps the suffix; if none does, the fullest that fits without it.
 * `reserve` is what the page adds after the title (" — Page 2").
 */
export function landingTitle(options: string[], more: string[] = [], reserve = ""): string {
  const fits = (t: string, max: number) => (t + reserve).length + TITLE_SUFFIX.length <= max;
  let title =
    options.find((t) => fits(t, TITLE_MAX)) ??
    options.find((t) => (t + reserve).length <= PAGE_TITLE_MAX) ??
    options[options.length - 1];
  for (const bit of more) {
    if (shownTitleLength(title + reserve) >= PAGE_TITLE_MIN) break;
    if (!title.includes(bit.trim())) title += bit;
  }
  return title;
}

type OgImages = NonNullable<Metadata["openGraph"]>["images"];

/** The branded card drawn by app/opengraph-image.tsx. */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "GOO Fashion — AI stylist and outfit builder",
};

interface PageMetadataInput {
  /** Without the brand: the root layout's title template appends " | GOO Fashion". */
  title: string;
  description: string;
  /** This page's own path. It becomes the canonical URL and og:url. */
  path: string;
  /** Link-card images. Left out, the site-wide card from app/opengraph-image. */
  images?: OgImages;
  /** Keep the page out of the index; its links are still followed. */
  noindex?: boolean;
}

/**
 * Metadata for a page that has no data-driven tags of its own: title,
 * description, a canonical pointing at the page itself and Open Graph tags that
 * describe it. Every indexable page needs its own canonical — one inherited from
 * the root layout told Google the whole site was a copy of the homepage.
 */
export function pageMetadata({ title, description, path, images, noindex }: PageMetadataInput): Metadata {
  return {
    // The same rule as a product's or an outfit's title: the suffix only when
    // it fits (G2-131). Without it "Jeans from Purple Brand, Racer
    // Worldwide® & Polo Ralph Lauren | GOO Fashion" ran to 75 characters.
    title: fittedTitle(title),
    description,
    // A page kept out of the index names no canonical: the two signals would
    // contradict each other.
    ...(noindex
      ? { robots: { index: false, follow: true } }
      : { alternates: { canonical: path } }),
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      type: "website",
      // Named explicitly: a page that sets its own openGraph block no longer
      // inherits the image Next derives from app/opengraph-image.tsx.
      images: images ?? [DEFAULT_OG_IMAGE],
    },
  };
}

// ── Currency ────────────────────────────────────────────────────────────────
// Signs and their position come from the site-wide table in lib/currency.

/**
 * Map a raw currency value (ISO code or bare symbol) to a valid ISO 4217 code.
 * Some legacy rows store "$" instead of "USD".
 */
export function normalizeCurrencyCode(currency?: string): string {
  if (!currency) return "USD";
  const raw = currency.trim();
  const bySymbol = CURRENCIES.find((c) => c.symbol === raw);
  if (bySymbol) return bySymbol.code;
  const code = raw.toUpperCase();
  // Any ISO code is kept, not only the switcher's seven (G2-128): an
  // Australian store's "AUD" read as "USD" put "$35 at 1 store" in the title of
  // a piece the page itself prints at $23.
  return /^[A-Z]{3}$/.test(code) ? code : "USD";
}

/**
 * Format a price for meta tags / titles: rounded to a whole number, en-US
 * thousands separators, a single currency sign in the conventional position.
 * Deterministic (does not depend on server locale).
 */
export function formatMetaPrice(amount: number, currency?: string): string {
  const code = normalizeCurrencyCode(currency);
  const num = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(amount));
  // A currency without a sign of ours keeps its code ("35 AUD"), never "$".
  const info = currencyInfo(code) ?? { symbol: code, position: "suffix" as const };
  return withCurrencySymbol(num, info);
}

// ── Outfit SEO (unique titles/descriptions) ──────────────────────────────────

const GENERIC_OUTFIT_NAMES = new Set([
  "community look", "look", "outfit", "untitled", "untitled look", "new look",
]);

/**
 * A placeholder rather than a name. The AI outfit generator's copy check
 * (`ai-outfits/copy.ts`) refuses one; the site shows an outfit's name as it is.
 */
export function isGenericName(name?: string): boolean {
  const n = (name ?? "").trim().toLowerCase();
  // The builder's own default ("Outfit 51") and its numbered variants.
  return !n || GENERIC_OUTFIT_NAMES.has(n) || /^(community |my )?(outfit|look)( #?\d+)?$/.test(n);
}

export interface OutfitSeo {
  /** Used for <h1>. */
  heading: string;
  title: string;
  description: string;
}

/**
 * The title, description and heading of an outfit's page.
 *
 * The heading is the outfit's own name, as the studio has it. It used to be put
 * together from the outfit's brands and style ("Y-3 + SP5DER streetwear look")
 * whatever the outfit was called, so the site showed a name the studio had
 * never seen; the site now shows what the studio wrote (CEO, 2026-10-29). The
 * title adds the piece count and the price: "Outfit 44 — 5 pieces from $2,094"
 * (the root layout's title template adds the brand).
 *
 * The description is the outfit's own too. Only an outfit without one gets the
 * sentence from its brands and price, and only in the meta tags, where a search
 * snippet needs some text — the page itself shows nothing in its place.
 */
export function buildOutfitSeo(outfit: Outfit, rates: Record<string, number> = DISPLAY_FALLBACK_RATES): OutfitSeo {
  const brands = [...new Set(outfit.items.map((i) => i.product?.brand).filter(Boolean))] as string[];
  const style = outfit.styleKeywords?.[0];
  const pieces = outfit.items.length;
  const price = outfitTotalLabel(outfit, rates);
  const seasons = outfit.seasons ?? [];

  const heading = outfitDisplayName(outfit);

  const piecesLabel = pieces ? `${pieces} piece${pieces === 1 ? "" : "s"}` : "";
  // No real price — no "from $0" (G2-107): the pieces alone, or just the name.
  const offer = price ? `${piecesLabel ? `${piecesLabel} ` : ""}from ${price}` : piecesLabel;
  // The piece count goes first when the whole title would be cut off in results.
  const full = [heading, offer].filter(Boolean).join(" — ");
  const plain = full.length + TITLE_SUFFIX.length <= TITLE_MAX ? full : price ? `${heading} from ${price}` : heading;

  // "Pink Layers — Streetwear outfit, 4 pieces from $894": the style and the
  // word "outfit" are what people search for ("streetwear outfits", G2-46),
  // and the studio's name rarely says both. A style the name already says
  // is not repeated ("Black Cargo Streetwear — outfit, …"). With the brand
  // suffix when it fits, without it when not; past 60 characters the title
  // falls back to the name, pieces and price as before.
  const styleName = style ? styleLabel(style) : "";
  const what = styleName && !heading.toLowerCase().includes(styleName.toLowerCase()) ? `${styleName} outfit` : "outfit";
  const keyed = [
    `${heading} — ${what}${offer ? `, ${offer}` : ""}`,
    ...(price ? [`${heading} — ${what} from ${price}`] : []),
  ];
  const title =
    keyed.find((t) => t.length + TITLE_SUFFIX.length <= TITLE_MAX) ?? keyed.find((t) => t.length <= TITLE_MAX) ?? plain;

  const own = (outfit.description ?? "").trim();
  const byBrands = brands.length ? ` featuring ${brands.slice(0, 3).join(", ")}` : "";
  const kind = [seasonsPhrase(seasons), style].filter(Boolean).join(" ");
  const description = own
    ? clipText(own, 160)
    : (
        `Shop this ${kind ? `${kind} ` : ""}look${byBrands}. ` +
        `${piecesLabel ? `${piecesLabel} ` : ""}styled together${price ? `, complete from ${price}` : ""} across leading retailers.`
      ).slice(0, 160);

  return { heading, title, description };
}

/**
 * The low end of an outfit's total as its page's "Total" prints it (G2-107):
 * the sum of its pieces' cheapest stores (`totalUsdRange`, lib/price, as
 * `OutfitTotal` adds them, each row rounded as printed — G2-129), with `rates` — the table the page is rendered with
 * (`storefrontRates`). The stored total was summed on the day the look was
 * published and drifted: "from $1,033" in the title over a $1,016 total. With
 * no pieces the stored total stands, as on the page. Null when the total is
 * not a real price (`isRealPrice`) — no "from $0" in the title.
 */
export function outfitTotalLabel(outfit: Outfit, rates: Record<string, number> = DISPLAY_FALLBACK_RATES): string | null {
  const toUsd = ratesToUsd(rates);
  const usd = outfit.items.length
    ? totalUsdRange(outfit.items.map((it) => it.product), toUsd).min
    : outfit.totalPriceMin;
  if (!isRealPrice(usd, "USD")) return null;
  if (!outfit.items.length) return applyFormat(usd, "USD", rates);
  // The rows' printed prices added up, as the page's total adds them (G2-129).
  const format = (amount: number, source?: string) => applyFormat(amount, "USD", rates, source);
  return shownTotal(outfit.items.map((it) => itemPrice(it.product, toUsd)), format, "USD");
}

// ── Colour variants ─────────────────────────────────────────────────────────

/**
 * The product that stands for a colour group in search: the one marked as the
 * group's main product, otherwise the newest — the same one the catalogue and
 * the sitemap list (`groupVariants` in lib/data/db). Every colour of the group
 * points its canonical here: they share a name, a description and a retailer,
 * so as separate pages they were near-duplicates with one title between them.
 */
export function primaryVariantId(product: Product): string {
  const group = product.variants ?? [];
  if (group.length < 2) return product.id;
  const marked = group.find((v) => v.isGroupPrimary);
  if (marked) return marked.id;
  const newest = [...group].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];
  return newest?.createdAt ? newest.id : product.id;
}

/**
 * The name to show for an outfit: its own, exactly as the studio has it — on
 * the card, the page and in search alike. A placeholder like "Outfit 51" used
 * to be swapped for one made from the brands and style ("Carhartt WIP + Air
 * Jordan streetwear look"), so Browse and the studio named the same outfit two
 * ways (CEO, 2026-10-29). An outfit stored with no name at all reads "Outfit".
 */
export function outfitDisplayName(outfit: Pick<Outfit, "name">): string {
  return (outfit.name ?? "").trim() || "Outfit";
}

/**
 * Whether an outfit's page belongs in search (G2-46): it has pieces, and a
 * picture — its own or one of a piece's, which its collage is made of. One
 * without either is an empty page in a result: `noindex`, and out of the sitemap.
 */
export function isOutfitIndexable(outfit: Pick<Outfit, "items" | "imageUrl">): boolean {
  if (!outfit.items?.length) return false;
  return Boolean(outfit.imageUrl?.trim()) || outfit.items.some((i) => Boolean(i.product?.imageUrl));
}

// ── Product meta description ─────────────────────────────────────────────────

/**
 * Text some feeds put in the description field that says nothing about the
 * piece: a reseller's condition or shipping line, the same on every product it
 * lists. As a meta description it made dozens of pages share one snippet. It
 * stays on the page itself, where the condition note is useful to a shopper.
 */
const BOILERPLATE_DESCRIPTIONS = [
  /^pre-verified and ready to ship/i,
  /^verified before shipping/i,
  /^items are new and unworn, but have imperfections/i,
  /^new with box/i,
  /^used, /i,
];

/** Whether a product description is a reseller's stock line, not copy about the piece. */
export function isBoilerplateDescription(text?: string): boolean {
  const t = (text ?? "").trim();
  return BOILERPLATE_DESCRIPTIONS.some((re) => re.test(t));
}

/**
 * Text cut to fit a search snippet: line breaks, bullets and runs of spaces
 * collapse to single spaces, and a cut lands on a word boundary with an
 * ellipsis instead of halfway through a word.
 */
export function clipText(text: string, max = 155): string {
  // A bulleted list reads as one run of clauses: "boots. Lace-up; padded collar".
  const flat = text
    .replace(/\s*\n+\s*[·•▪]\s*/g, (_m, at: number, all: string) =>
      /[.!?:;,]$/.test(all.slice(0, at).trimEnd()) ? " " : "; ",
    )
    .replace(/[\s·•▪]+/g, " ")
    .trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–—-]+$/, "");
  return `${atWord || cut}…`;
}

/** The product's colour as a plain word, or undefined: retailers also write "25 Years/Black/Silver". */
function plainColor(product: Product): string | undefined {
  const first = shownColourName(product.colors?.[0]);
  return /^[a-z][a-z -]{2,19}$/i.test(first) ? first : undefined;
}

/** Shortest description worth showing as a snippet; anything less is filler. */
const MIN_OWN_DESCRIPTION = 60;

/**
 * The price and the number of stores as a search result states them: "from
 * $120 at 3 stores", "$120 at 1 store". The count is the page's own — every
 * store it lists (ProductClient's `storeCount`). A product with no store
 * listed has only its price; one with no real price (`lowestPrice` null,
 * G2-98) has none — an empty label rather than "$0".
 */
export function productOfferLabel(product: Product, lowestPrice: string | null): string {
  if (!lowestPrice) return "";
  const stores = product.retailers?.length ?? 0;
  if (stores > 1) return `from ${lowestPrice} at ${stores} stores`;
  return stores === 1 ? `${lowestPrice} at 1 store` : `from ${lowestPrice}`;
}

/** The longest product `<title>` (G2-98), the site suffix included when there is one. */
export const PRODUCT_TITLE_MAX = 65;

/** Text cut at a word to at most `max` characters, with "…" when cut. */
function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–—|/-]+$/, "");
  return `${atWord || cut}…`;
}

/**
 * The title of a product page, always in one order (G2-98): the name, the
 * brand, the price and the number of stores (G2-47) — "Loose Tapered Pant —
 * Gramicci — from $120 at 3 stores". In results the price is what sets one
 * listing of a piece apart from the next. The root layout's title template
 * adds the site name when it still fits (`fittedTitle`).
 *
 * The name is the one the page shows (`displayProductName`, G2-93), which
 * drops a leading brand and the store's tails; the brand is named only when
 * the name does not carry it (a collaboration: "Nike x Off-White Hoodie").
 * Never longer than `PRODUCT_TITLE_MAX`: first the store count goes ("from
 * $120"), then the name is cut at a word. A product with no real price has
 * none in its title.
 */
export function productTitle(product: Product, lowestPrice: string | null): string {
  const name = displayProductName(product);
  const own = (product.brand ?? "").trim();
  // No brand on record names none — no empty part between dashes (G2-107).
  const brand = !own || name.toLowerCase().includes(own.toLowerCase()) ? "" : own;
  const full = productOfferLabel(product, lowestPrice);
  const short = lowestPrice ? ((product.retailers?.length ?? 0) === 1 ? lowestPrice : `from ${lowestPrice}`) : "";
  const join = (n: string, offer: string) => [n, brand, offer].filter(Boolean).join(" — ");
  for (const offer of [full, short]) {
    const title = join(name, offer);
    if (title.length <= PRODUCT_TITLE_MAX) return title;
  }
  // What follows the name, with its " — ". A brand too long to leave the
  // name 12 characters is cut instead; the price is never cut.
  const priceTail = short ? short.length + 3 : 0;
  const brandMax = Math.max(8, PRODUCT_TITLE_MAX - priceTail - 15 - 3);
  const shownBrand = brand && cutAtWord(brand, brandMax);
  const tail = [shownBrand, short].filter(Boolean).join(" — ");
  const room = PRODUCT_TITLE_MAX - (tail ? tail.length + 3 : 0);
  return [cutAtWord(name, Math.max(12, room)), tail].filter(Boolean).join(" — ");
}

/**
 * The meta description of a product page. It opens with the price and the
 * number of stores, so a snippet shows them wherever it is cut (G2-47). Then
 * the product's own copy when there is enough of it, otherwise a line built
 * from the product: what it is and who makes it. No real price — no price.
 */
export function productMetaDescription(product: Product, lowestPrice: string | null): string {
  const offer = productOfferLabel(product, lowestPrice);
  const own = (product.description ?? "").trim();
  if (own.replace(/\s+/g, " ").length >= MIN_OWN_DESCRIPTION && !isBoilerplateDescription(own)) {
    return clipText(offer ? `${offer[0].toUpperCase()}${offer.slice(1)}. ${own}` : own);
  }
  const color = plainColor(product);
  const name = displayProductName(product);
  const brand = (product.brand ?? "").trim();
  const byBrand = !brand || name.toLowerCase().includes(brand.toLowerCase()) ? "" : ` by ${brand}`;
  const inColor = color && !name.toLowerCase().includes(color.toLowerCase()) ? ` in ${color.toLowerCase()}` : "";
  return clipText(`${name}${byBrand}${inColor}${offer ? `, ${offer}` : ""}. Compare prices and buy from the original retailer on GOO.`);
}

// ── Product styling copy (thin-affiliate mitigation) ─────────────────────────

const COMPLEMENTARY: Record<string, string[]> = {
  outerwear: ["tops", "bottoms", "footwear"],
  blazers: ["shirts", "bottoms", "footwear"],
  tops: ["bottoms", "outerwear", "footwear"],
  shirts: ["bottoms", "outerwear", "footwear"],
  knitwear: ["bottoms", "outerwear", "footwear"],
  bottoms: ["tops", "footwear", "outerwear"],
  jeans: ["tops", "footwear", "outerwear"],
  shorts: ["tops", "footwear", "accessories"],
  skirts: ["tops", "footwear", "outerwear"],
  dresses: ["footwear", "outerwear", "bags"],
  jumpsuits: ["footwear", "outerwear", "accessories"],
  footwear: ["bottoms", "tops", "outerwear"],
  bags: ["outerwear", "footwear", "accessories"],
  accessories: ["outerwear", "footwear", "bags"],
  swimwear: ["accessories", "footwear", "outerwear"],
};

/**
 * One piece of a category, for "A streetwear top from …". The category ids are
 * plural ("tops"), so "A tops piece" is what the sentence read before G2-82.
 */
const PIECE_NOUN: Record<string, string> = {
  outerwear: "outerwear piece",
  blazers: "blazer",
  tops: "top",
  shirts: "shirt",
  knitwear: "knit",
  bottoms: "pair of trousers",
  jeans: "pair of jeans",
  shorts: "pair of shorts",
  skirts: "skirt",
  dresses: "dress",
  jumpsuits: "jumpsuit",
  footwear: "pair of shoes",
  bags: "bag",
  accessories: "accessory",
  swimwear: "swimwear piece",
};

export interface StylingNotes {
  /** Short, unique styling paragraph derived from the product's own attributes. */
  text: string;
  /** Complementary categories to pair with, for a "wear it with" cue. */
  pairWith: string[];
}

/**
 * Generate a short, deterministic styling paragraph from a product's existing
 * attributes (brand, style, material, colour, category). This adds original
 * on-page copy so catalog pages aren't pure thin-affiliate duplicates of the
 * source feed. It only uses data already rendered on the page.
 */
export function buildStylingNotes(product: Product): StylingNotes {
  const style = product.styleKeywords?.[0];
  const color = shownColourName(product.colors?.[0]).toLowerCase() || undefined;
  const category = product.category;
  const pairWith = COMPLEMENTARY[category] ?? ["footwear", "accessories"];

  const noun = PIECE_NOUN[category] ?? "piece";
  const words = style ? `${style} ${noun}` : noun;
  const lead = `${/^[aeiou]/i.test(words) ? "An" : "A"} ${words} from ${product.brand}`;
  const colorBit = color ? ` Its ${color} tone keeps it easy to combine across a wardrobe.` : "";
  const materialBit = product.material ? ` Made from ${product.material.toLowerCase()}.` : "";
  const pairBit = ` Style it with ${pairWith.slice(0, 2).join(" and ")} to finish the look.`;

  const text = `${lead}.${materialBit}${colorBit}${pairBit}`.replace(/\s+/g, " ").trim();
  return { text, pairWith };
}

// ── JSON-LD builders ─────────────────────────────────────────────────────────

const AVAILABILITY: Record<string, string> = {
  "in stock": "https://schema.org/InStock",
  "low stock": "https://schema.org/LimitedAvailability",
  "sold out": "https://schema.org/OutOfStock",
};

function availabilityUrl(a?: string): string {
  return AVAILABILITY[(a ?? "").toLowerCase()] ?? "https://schema.org/InStock";
}

/**
 * A price as the page's first HTML prints it, which is what Google compares
 * product markup against: in dollars, converted with the storefront's fallback
 * rates and rounded to whole units, exactly as `applyFormat` displays it
 * (lib/context/currency-context). The store's own euro figure here sat next to
 * a "$250" on the page for every product priced in euros.
 *
 * A currency the storefront has no rate for keeps its own amount and code: the
 * page cannot show it in dollars either, and the markup should not invent one.
 */
function displayedPrice(
  amount: number,
  currency?: string,
  rates: Record<string, number> = DISPLAY_FALLBACK_RATES,
): { price: number; priceCurrency: string } {
  const code = normalizeCurrencyCode(currency);
  if (code === "USD") return { price: Math.round(amount), priceCurrency: "USD" };
  const rate = rates[code];
  if (!rate || rate <= 0) return { price: Number(amount.toFixed(2)), priceCurrency: code };
  return { price: Math.round(amount / rate), priceCurrency: "USD" };
}

/**
 * `displayedPrice` as text, the way the page prints it: "$250". A product or
 * outfit page passes `rates` — the table it is rendered with
 * (`storefrontRates`, G2-107); without them the fallback table is used.
 */
export function displayedPriceLabel(amount: number, currency?: string, rates?: Record<string, number>): string {
  const { price, priceCurrency } = displayedPrice(amount, currency, rates);
  return formatMetaPrice(price, priceCurrency);
}

/**
 * Whether a price may be quoted in the markup: a real one (`isRealPrice`,
 * G2-98). A store with 0 or a misread "€1.407" is left out, as the page
 * leaves it out of "From".
 */
function quotable(amount: number, currency?: string): boolean {
  return isRealPrice(amount, normalizeCurrencyCode(currency), fallbackToUsd);
}

/**
 * Build an Offer / AggregateOffer block from the product's stores that have a
 * real price, or from its catalogue price when it has no store. Undefined when
 * there is no real price to quote: the page then says "Price on the store's
 * site", and markup with "price: 0" would contradict it (G2-98).
 */
function buildOffers(product: Product, productUrl: string, rates?: Record<string, number>): Record<string, unknown> | undefined {
  const all = product.retailers ?? [];
  const retailers = all.filter((r) => quotable(r.price, r.currency ?? product.currency));

  if (retailers.length === 0) {
    if (!quotable(product.priceMin, product.currency)) return undefined;
    return {
      "@type": "Offer",
      ...displayedPrice(product.priceMin, product.currency, rates),
      availability: "https://schema.org/InStock",
      url: productUrl,
    };
  }

  const offers = retailers.map((r) => ({
    "@type": "Offer",
    ...displayedPrice(r.price, r.currency ?? product.currency, rates),
    availability: availabilityUrl(r.availability),
    url: r.url || productUrl,
    seller: { "@type": "Organization", name: r.name },
  }));

  if (offers.length === 1) return offers[0];

  // The range is stated in one currency, so it spans the offers that are in it.
  const currency = offers[0].priceCurrency;
  const prices = offers.filter((o) => o.priceCurrency === currency).map((o) => o.price);
  return {
    "@type": "AggregateOffer",
    lowPrice: Math.min(...prices),
    highPrice: Math.max(...prices),
    offerCount: offers.length,
    priceCurrency: currency,
    offers,
  };
}

/**
 * The item's condition when a reseller's note says it isn't simply new. Left
 * out otherwise: most of the catalogue is new stock, and the markup should not
 * assert what the record doesn't say.
 */
function itemCondition(product: Product): string | undefined {
  const text = `${product.name} ${product.description ?? ""}`.toLowerCase();
  if (/\b(pre-owned|preowned|second-hand|used condition|gently used|worn once)\b/.test(text)) {
    return "https://schema.org/UsedCondition";
  }
  if (/\b(imperfections?|defects?|damaged)\b/.test(text)) return "https://schema.org/DamagedCondition";
  return undefined;
}

/**
 * `rates`: the table the page prints its prices with (`storefrontRates`), so
 * the offers state the dollars the page shows (G2-107).
 */
export function productJsonLd(product: Product, rates?: Record<string, number>): Record<string, unknown> {
  const url = absoluteUrl(`/product/${product.id}`);
  const images = product.images?.length
    ? product.images
    : product.imageUrl
      ? [product.imageUrl]
      : undefined;
  const color = plainColor(product);
  const condition = itemCondition(product);
  const offers = buildOffers(product, url, rates);
  // A product imported without a brand names none, rather than "" (G2-107).
  const brand = (product.brand ?? "").trim();
  if (offers && condition) {
    const list = (offers.offers as Record<string, unknown>[] | undefined) ?? [offers];
    for (const offer of list) offer.itemCondition = condition;
  }

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    // As the page shows it: no store tail, no brand again (G2-123).
    name: displayProductName(product),
    ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
    ...(images ? { image: images } : {}),
    ...(product.description ? { description: product.description } : {}),
    ...(product.category ? { category: product.category } : {}),
    ...(product.material ? { material: product.material } : {}),
    ...(color ? { color } : {}),
    // Codes that identify the item anywhere — how search engines match this
    // page to the same product elsewhere. gtin is verified before it is stored.
    ...(product.gtin ? { gtin: product.gtin } : {}),
    ...(product.mpn ? { mpn: product.mpn } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(offers ? { offers } : {}),
    url,
  };
}

export function outfitJsonLd(outfit: Outfit, heading: string, description?: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: heading,
    url: absoluteUrl(`/outfit/${outfit.id}`),
    ...(description ? { description } : {}),
    ...(outfit.imageUrl && /^https?:\/\//.test(outfit.imageUrl) ? { image: outfit.imageUrl } : {}),
    numberOfItems: outfit.items.length,
    itemListElement: outfit.items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: absoluteUrl(`/product/${item.product.id}`),
      name: displayProductName(item.product),
      ...(item.product.imageUrl ? { image: item.product.imageUrl } : {}),
    })),
  };
}

export function breadcrumbJsonLd(items: { name: string; url?: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.url ? { item: it.url } : {}),
    })),
  };
}

/**
 * The brand's profiles elsewhere: Instagram, TikTok and the like (G2-44). One
 * full URL per line; the company markup lists them as `sameAs`, which is how
 * Google ties those profiles to the site.
 */
export const SOCIAL_PROFILES: readonly string[] = [
  "https://www.instagram.com/goo_fashi0n/",
  "https://www.tiktok.com/@goofashi0n",
];

/**
 * The other names people search the brand by (G2-44). The markup's own name
 * stays `SITE_NAME`, as in the home page title: "GOO" alone is a word other
 * sites own, and Google trusts a site name that matches the title.
 */
const BRAND_ALTERNATE_NAMES = ["GOO", "goo-fashion.com"];

export function organizationJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    alternateName: BRAND_ALTERNATE_NAMES,
    url: SITE_URL,
    // app/icon.png: the real 512×512 brand mark (the site icon), not a
    // system-font render. Google wants a real image of at least 112×112.
    logo: absoluteUrl("/icon.png"),
    description: "AI-powered fashion stylist and aggregator — curated outfits and premium fashion from leading retailers.",
    ...(SOCIAL_PROFILES.length ? { sameAs: [...SOCIAL_PROFILES] } : {}),
  };
}

/**
 * The site's name for Google's "site name" in results, with the other names
 * people search it by. No SearchAction: Google retired the sitelinks search
 * box it fed in November 2024.
 */
export function websiteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: BRAND_ALTERNATE_NAMES,
    url: SITE_URL,
  };
}

/** The default byline of the journal — the brand itself, not a person. */
function isHouseAuthor(name: string): boolean {
  return /^goo( fashion)?( journal| team)?$/i.test(name.trim());
}

export function blogPostingJsonLd(post: {
  title: string;
  excerpt?: string;
  coverImageUrl?: string;
  publishedAt?: string;
  updatedAt?: string;
  authorName: string;
  category?: string;
  slug: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    ...(post.excerpt ? { description: post.excerpt } : {}),
    ...(post.coverImageUrl ? { image: post.coverImageUrl } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
    // Posts written "by GOO" are the publication's, not a person's: marking the
    // brand up as a Person is the kind of authorship signal Google discounts.
    author: isHouseAuthor(post.authorName)
      ? { "@type": "Organization", name: SITE_NAME, url: SITE_URL }
      : { "@type": "Person", name: post.authorName },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: absoluteUrl("/icon.png") },
    },
    ...(post.category ? { articleSection: post.category } : {}),
    mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(`/blog/${post.slug}`) },
  };
}
