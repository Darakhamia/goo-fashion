/**
 * The name of a product as the storefront shows it (G2-93).
 *
 * Stores send names that read badly next to the brand line above them: the
 * brand again ("adidas Samba OG" under "Adidas"), the whole name in capitals
 * ("SUEDE LEATHER JARVIS SNEAKER"), an article number ("M-MILI083C-C68"), or a
 * bare word ("Shirt"). This tidies the name for display only — the row in the
 * database keeps what the store sent, and the admin shows that.
 *
 * Every place that shows a name next to its brand uses this: the card, the
 * product page, the bag, a look's pieces, the builder, and the page title.
 * The result never repeats the brand at the start; the brand is shown beside
 * it (or added by `productTitle` in the title).
 *
 * No imports: the storefront, the server and `npm run name:check` (plain Node)
 * all load this file as is.
 */

export interface NameSource {
  name: string;
  brand?: string | null;
  /** The filter subcategory, e.g. "Sneakers", "T-Shirts". */
  subcategory?: string | null;
  /** The catalogue category id, e.g. "footwear" — used when there is no subcategory. */
  category?: string | null;
  /** The first one, if it is a plain colour, goes into a built name. */
  colors?: string[] | null;
}

// ── Capitals ────────────────────────────────────────────────────────────────

/** Words left in lower case inside a title ("Dress with Plastron"). */
const MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "by", "de", "du", "for", "in", "of", "on", "or", "the", "to", "with"]);

/** Short words kept in capitals when the rest is lowered. */
const ABBREVIATIONS = new Set([
  "og", "usa", "uk", "us", "ny", "nyc", "la", "nba", "nfl", "mlb", "nhl", "tv", "dj", "ok", "vip", "ii", "iii", "iv",
  "xs", "xl", "xxl", "uv", "acg", "gtx", "gg", "cc", "lv", "erd", "bmx", "diy", "3d", "id",
]);

const LETTER = /\p{L}/u;
const LOWER = /\p{Ll}/u;
const UPPER = /\p{Lu}/u;

/** Has letters, and every letter is a capital. */
function isAllCaps(text: string): boolean {
  return UPPER.test(text) && !LOWER.test(text);
}

/** "LEATHER" → "Leather", "T-SHIRT" → "T-Shirt", "ROSEMARY’S" → "Rosemary’s". */
function capitalise(word: string): string {
  return word
    .split(/(?<=[-/])/)
    .map((part) => {
      const at = part.search(LETTER);
      if (at < 0) return part;
      return part.slice(0, at) + part[at].toUpperCase() + part.slice(at + 1).toLowerCase();
    })
    .join("");
}

/** The bare letters of a word, lower case: "(URC562L1)" → "urcl". */
function bare(word: string): string {
  return word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * A name sent in capitals, in title case. Words of the brand keep the brand's
 * own spelling; numbers, words with digits ("RC56", "2010"), words without a
 * vowel ("JR") and known abbreviations ("OG", "NYC") stay as they are.
 */
function fromCapitals(name: string, brand: string): string {
  const brandWords = new Map<string, string>();
  for (const w of brand.split(/\s+/)) if (bare(w)) brandWords.set(bare(w), w);

  return name
    .split(/(\s+)/)
    .map((token, i) => {
      if (/^\s+$/.test(token) || !LETTER.test(token)) return token;
      const key = bare(token);
      const own = brandWords.get(key);
      if (own && token.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase() === key) {
        // Swap the letters for the brand's spelling, keep the punctuation around them.
        return token.replace(/[\p{L}\p{N}][\p{L}\p{N}.&]*[\p{L}\p{N}]|[\p{L}\p{N}]/u, own);
      }
      if (/\d/.test(token) || ABBREVIATIONS.has(key)) return token;
      if (key.length > 1 && !/[aeiouy]/.test(key) && /^[a-z]+$/.test(key)) return token;
      if (i > 0 && MINOR_WORDS.has(key)) return token.toLowerCase();
      return capitalise(token);
    })
    .join("");
}

// ── Brand at the start ──────────────────────────────────────────────────────

/**
 * The name without the brand it starts with: "adidas Samba OG" by Adidas →
 * "Samba OG". A collaboration keeps its brand ("Nike x Off-White Hoodie"),
 * since "x Off-White Hoodie" would read worse than the repeat.
 */
function withoutBrand(name: string, brand: string): string {
  const b = brand.trim();
  if (!b || name.length <= b.length) return name;
  if (name.slice(0, b.length).toLowerCase() !== b.toLowerCase()) return name;
  const after = name.slice(b.length);
  // The brand must end at a word boundary: "Nike" is not the start of "Nikesh".
  if (!/^[\s\-–—|/:·,]/.test(after)) return name;
  const rest = after.replace(/^[\s\-–—|/:·,]+/, "").trim();
  if (/^(x|×|&|and)\s/i.test(rest)) return name;
  // Nothing but a quoted colourway left ("Nike 'Black'") — keep it whole.
  if (!LETTER.test(rest.replace(/(['"‘’“”]).*?\1/g, "").replace(/['"‘’“”].*$/, ""))) return name;
  return rest;
}

// ── The store's tails ───────────────────────────────────────────────────────

/** A fit note that is not part of the name: "The Iconic Oxford Shirt - All Fits". */
const FIT_TAIL = /\s+[-–—]\s+all fits$/i;

/**
 * The size a store hangs on a one-off piece (G2-123): "1998 Embroidered
 * Sweater - Size XL", "… - Size L/XL". The size is shown with the store's
 * offer, not in the name.
 */
export const SIZE_TAIL = /\s+[-–—]\s+size\s+[\p{L}\p{N}./]{1,8}$/iu;

/** Words a store adds after its own name: "HellStar Clothing", "Burberry Official". */
const STORE_WORDS = new Set(["", "clothing", "official", "officialstore", "officialsite", "store", "shop", "online", "onlinestore"]);

/**
 * Whether a tail after " | " or " - " is the store talking about itself, not
 * the piece: it says "official" ("Burberry® Official"), or it is the brand
 * with at most a store word ("HellStar Clothing"). A tail that only names a
 * material or a line — "Polartec® 200", "GORE-TEX™ Pro", "Nike SB",
 * "Nike x Stussy" — is part of the name, and so is who it is for ("- Men").
 */
function isStoreTail(tail: string, brand: string): boolean {
  if (/\bofficial\b/i.test(tail)) return true;
  const b = bare(brand);
  const t = bare(tail);
  return !!b && t.startsWith(b) && STORE_WORDS.has(t.slice(b.length));
}

/**
 * The name without what the store's page title added to it (G2-98):
 * "Check Trousers in Knight - Men | Burberry® Official" → "Check Trousers in
 * Knight - Men", "Hellstar Ept Shirt Cream - HellStar Clothing" → "Hellstar
 * Ept Shirt Cream", "1998 Embroidered Sweater - Size XL" → "1998 Embroidered
 * Sweater" (G2-123). Who the piece is for stays: "Tee - Men" and "Tee - Women"
 * are two pieces. A " | " that is left is part of the name ("Long Sleeve |
 * Heaven On Earth", a print's name) and reads as a dash: a page title already
 * uses "|" to separate the site.
 */
export function withoutStoreTails(name: string, brand: string): string {
  let out = name;
  for (let i = 0; i < 4; i++) {
    const before = out;
    const pipe = /\s*\|\s*([^|]*)$/.exec(out);
    if (pipe && pipe.index > 0 && isStoreTail(pipe[1], brand)) out = out.slice(0, pipe.index);
    const dash = /\s+[-–—]\s+([^-–—]+)$/.exec(out);
    if (dash && dash.index > 0 && isStoreTail(dash[1], brand) && bare(dash[1]) !== bare(out.slice(0, dash.index))) {
      out = out.slice(0, dash.index);
    }
    out = out.replace(FIT_TAIL, "").replace(SIZE_TAIL, "").trim();
    if (out === before) break;
  }
  return (out || name).replace(/\s+\|\s+/g, " – ").replace(/\u200b/g, "").trim();
}

// ── Article numbers and bare words ──────────────────────────────────────────

/**
 * The whole name is a code, not words: "M-MILI083C-C68", "W-TSHIRT26CEV-C8",
 * "UTFOA30A", "RC56 (URC562L1)". Every word is capitals and digits, and at
 * least one mixes letters with digits or is a capitals-only run with a dash.
 * Model names with digits next to real words ("Gel-NYC", "P-6000", "990v6")
 * are not codes.
 */
export function isArticleCode(name: string): boolean {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 3) return false;
  if (!words.every((w) => /^\(?[A-Z0-9][A-Z0-9\-/.]*\)?$/.test(w))) return false;
  // Every word is a code: "V5C TEE WHITE" has real words and is a name.
  return words.every((w) => {
    const parts = w.replace(/[()]/g, "").split("-").filter(Boolean);
    // Letters and digits in one part ("MILI083C", "URC562L1", "C68").
    if (parts.some((p) => /[A-Z]/.test(p) && /\d/.test(p))) return true;
    // Three dash-separated parts or more ("M-994-C19"); "P-6000" is a model.
    return parts.length >= 3;
  });
}

/** One word that only says what kind of thing it is: "Shirt", "Jacket", "Loafers". */
const GENERIC_WORDS = new Set([
  "shirt", "shirts", "tshirt", "tee", "tops", "jacket", "coat", "blazer", "hoodie", "sweatshirt",
  "sweater", "jumper", "cardigan", "crewneck", "polo", "vest", "pants", "trousers", "trackpants", "jeans",
  "shorts", "skirt", "dress", "jumpsuit", "hat", "cap", "beanie", "scarf", "belt", "bag", "tote", "wallet",
  "sneakers", "sneaker", "shoes", "shoe", "boots", "boot", "sandal", "sandals", "loafers", "loafer",
  "slides", "socks", "gloves", "sunglasses", "watch", "joggers",
]);

/** Names the shopper reads as a pair or a plural item: kept as the filter has them. */
const PLURAL_ITEMS = /(boots|shoes|sneakers|sandals|loafers|slippers|slides|trainers|mules|heels|flats|pants|trousers|jeans|shorts|leggings|joggers|sweatpants|trackpants|sunglasses|glasses|opticals|socks|gloves|briefs|boxers)$/i;

/** "T-Shirts" → "T-Shirt", "Hoodies" → "Hoodie", "Dresses" → "Dress"; pairs stay ("Boots"). */
function singular(subcategory: string): string {
  const s = subcategory.trim();
  if (PLURAL_ITEMS.test(s)) return s;
  if (/(ch|sh|ss|x)es$/i.test(s)) return s.slice(0, -2);
  if (/[^s]s$/i.test(s)) return s.slice(0, -1);
  return s;
}

/** The catalogue category as a noun, when there is no subcategory. */
const CATEGORY_NOUN: Record<string, string> = {
  outerwear: "Jacket", tops: "Top", shirts: "Shirt", bottoms: "Pants", jeans: "Jeans", shorts: "Shorts",
  skirts: "Skirt", footwear: "Shoes", accessories: "Accessory", bags: "Bag", dresses: "Dress",
  jumpsuits: "Jumpsuit", knitwear: "Knit", blazers: "Blazer", swimwear: "Swimwear",
};

/** Words a plain colour is made of: "Black", "Light Blue", "Metallic Grey", "Off White". */
const COLOUR_WORDS = new Set([
  "black", "white", "grey", "gray", "blue", "navy", "red", "green", "brown", "beige", "pink", "purple",
  "violet", "yellow", "orange", "silver", "gold", "cream", "ivory", "khaki", "olive", "burgundy", "tan",
  "camel", "ecru", "sand", "taupe", "charcoal", "bordeaux", "maroon", "mint", "lilac", "teal", "turquoise",
  "multicolor", "multicolour", "stone", "nude", "coral", "mustard", "rust", "chocolate", "espresso",
  "light", "dark", "pale", "deep", "bright", "metallic", "off", "washed", "neon",
]);

/** Colours some stores send in Spanish (New Rock: "NEGRO", "NEGROLining"). */
const COLOUR_ALIASES: Record<string, string> = {
  negro: "Black", blanco: "White", gris: "Grey", marron: "Brown", rojo: "Red", azul: "Blue", verde: "Green",
  plata: "Silver",
};

/** The first colour when it is a plain one, in title case; otherwise nothing. */
function plainColour(colors: string[] | null | undefined): string {
  const first = (colors?.[0] ?? "").trim();
  // Also glued to the next word: "NEGROLining", "ROJONEGRO" — the first one counts.
  const spanish = /^(negro|blanco|gris|marron|rojo|azul|verde|plata)/i.exec(first);
  if (spanish) return COLOUR_ALIASES[spanish[1].toLowerCase()];
  if (!first || first.length > 24) return "";
  const words = first.split(/[\s-]+/);
  if (!words.every((w) => COLOUR_WORDS.has(w.toLowerCase()))) return "";
  // "light" alone is not a colour.
  if (!words.some((w) => !["light", "dark", "pale", "deep", "bright", "metallic", "off", "washed", "neon"].includes(w.toLowerCase()))) return "";
  return words.map(capitalise).join(" ");
}

/** What kind of thing this is, as a noun: the subcategory, else the category. */
function kindOf(source: NameSource): string {
  const sub = (source.subcategory ?? "").trim();
  if (sub && !sub.includes("/")) return singular(sub);
  if (sub) return sub.split("/")[0].trim();
  return CATEGORY_NOUN[(source.category ?? "").toLowerCase()] ?? "";
}

// ── The name ────────────────────────────────────────────────────────────────

/**
 * The product's name as the shop window shows it, beside its brand.
 *
 * - The store's tails go (G2-98): "… - Women | Burberry® Official" → "… - Women".
 * - The brand at the start goes: "adidas Samba OG" → "Samba OG".
 * - A name in capitals is put in title case; the brand's words and
 *   abbreviations keep their spelling: "TOM FORD SLIM T BELT" → "Slim T Belt".
 * - An article number gets colour and kind in front, the code stays at the
 *   end: "M-MILI083C-C68" (black boots) → "Black Boots M-MILI083C-C68".
 * - A bare kind word gets the colour: "Shirt" (blue) → "Blue Shirt"; a bare
 *   model name gets the kind: "Palermo" (sneakers) → "Palermo Sneakers".
 *
 * When nothing better can be built the name is returned trimmed, so a strange
 * name is never replaced by an empty one.
 */
export function displayProductName(source: NameSource): string {
  const original = (source.name ?? "").replace(/\s+/g, " ").trim();
  if (!original) return original;
  const brand = (source.brand ?? "").trim();

  if (isArticleCode(original)) {
    // Without a kind there is nothing to say instead of the code.
    if (!kindOf(source)) return original;
    // The code stays at the end: it tells apart dozens of "Black Boots" from
    // one brand, and it is what people search for ("New Rock M-994").
    return [plainColour(source.colors), kindOf(source), original].filter(Boolean).join(" ");
  }

  let name = withoutBrand(withoutStoreTails(original, brand), brand);
  // Two words or more: a single capitals word is as likely a model ("BAPE") as shouting.
  if (isAllCaps(name) && /\s/.test(name) && name.replace(/[^\p{L}]/gu, "").length > 3) name = fromCapitals(name, brand);

  if (!/\s/.test(name)) {
    const kind = kindOf(source);
    const key = bare(name);
    if (GENERIC_WORDS.has(key) || (kind && bare(kind) === key) || (kind && bare(singular(kind)) === key)) {
      // "Shirt" → "Blue Shirt". The store's own word stays ("Loafers", "Crewneck").
      const colour = plainColour(source.colors);
      return colour ? `${colour} ${capitalise(name)}` : capitalise(name);
    }
    // A model name: say what it is, unless it already does ("Gel-NYC Sneakers").
    if (kind && !name.toLowerCase().includes(bare(kind))) return `${name} ${kind}`;
  }
  return name;
}
