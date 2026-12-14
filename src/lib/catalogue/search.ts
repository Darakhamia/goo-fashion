/**
 * The words search of the /browse catalogue (G2-111).
 *
 * It used to look for the whole query, as one string, in the name the store
 * sent, the brand or the category. So "nike hoodie" found nothing (no name
 * holds those two words side by side), and neither did "black boots": the card
 * reads "Black Boots M-994-C19", but the row holds only "M-994-C19" — the
 * storefront builds that name from the colour and the kind (lib/product-name).
 *
 * Now the query is cut into words, and a piece matches when every word is
 * somewhere in its text — at the start of a word there — brand, the name the
 * store sent, the name the card shows, category, subcategory and colours, in
 * any order. Pieces holding the whole query as typed ("M-994") come first. A word also matches
 * its singular ("dresses" → "dress"), and a Ukrainian word for a kind of piece
 * or a colour matches its English one ("кросівки" → "sneaker"). A word written
 * several ways is one word: "tshirt", "t shirt", "tee shirt" are "t-shirt"
 * (G2-127). When that finds nothing, a second pass forgives one typo in a
 * brand ("burbery", "new rok") or in a word for a kind of piece, a colour or a
 * material ("hodie", "sneekers", "jaket", "trousrs" — G2-127).
 *
 * Shared by the browser and the server, like lib/catalogue/query: no imports
 * that are server-only.
 */
import { displayProductName } from "@/lib/product-name";
import type { Product } from "@/lib/types";

/**
 * The longest search the catalogue takes (G2-173): the search field stops at
 * it, and a longer `q` in an address or a request is cut to it — the page, its
 * heading and the server all see the same words.
 */
export const LONGEST_SEARCH = 100;

/**
 * Whether a query has nothing to search by once its signs are gone ("<>&",
 * "&", "!!!") — G2-173. Such a query finds nothing; it used to find the whole
 * catalogue, as if nothing had been typed.
 */
export function blankQuery(query: string): boolean {
  return query.trim() !== "" && normalise(query) === "";
}

/** Lower case, accents off, every run of other characters one space. */
export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** All a piece answers to, as one normalised string with spaces around. */
export function searchText(p: Product): string {
  const parts = [
    p.brand,
    p.name,
    displayProductName(p),
    p.category,
    p.subcategory ?? "",
    ...(p.colors ?? []),
  ];
  return ` ${normalise(parts.join(" "))} `;
}

/**
 * Ukrainian words → the English words the catalogue uses. Keyed by the start
 * of the word, so every ending matches: "кросівки", "кросівок", "кросівка".
 */
const UKRAINIAN: [string, string[]][] = [
  ["кросів", ["sneaker"]],
  ["кеди", ["sneaker"]],
  ["кед", ["sneaker"]],
  ["взут", ["footwear", "shoe", "sneaker", "boot"]],
  ["туфл", ["shoe", "loafer", "pump"]],
  ["черевик", ["boot"]],
  ["чобіт", ["boot"]],
  ["чобот", ["boot"]],
  ["сандал", ["sandal"]],
  ["капц", ["slipper", "slide"]],
  ["шльоп", ["slide", "flip"]],
  ["худі", ["hoodie"]],
  ["толстов", ["hoodie", "sweatshirt"]],
  ["світшот", ["sweatshirt"]],
  ["кофт", ["sweatshirt", "cardigan", "knit"]],
  ["светр", ["sweater", "knit"]],
  ["кардиган", ["cardigan"]],
  ["футбол", ["t shirt", "tee"]],
  ["лонгслів", ["long sleeve"]],
  ["сорочк", ["shirt"]],
  ["поло", ["polo"]],
  ["майк", ["tank", "vest"]],
  ["топ", ["top"]],
  ["курт", ["jacket"]],
  ["пухов", ["puffer", "down"]],
  ["пальт", ["coat"]],
  ["тренч", ["trench"]],
  ["жилет", ["vest", "gilet"]],
  ["піджак", ["blazer"]],
  ["жакет", ["blazer", "jacket"]],
  ["костюм", ["suit"]],
  ["сукн", ["dress"]],
  ["сукон", ["dress"]],
  ["платт", ["dress"]],
  ["спідниц", ["skirt"]],
  ["штан", ["trousers", "pants"]],
  ["брюк", ["trousers", "pants"]],
  ["джинс", ["jeans", "denim"]],
  ["шорт", ["shorts"]],
  ["легінс", ["leggings"]],
  ["білизн", ["underwear"]],
  ["шкарпет", ["socks"]],
  ["сумк", ["bag"]],
  ["сумоч", ["bag"]],
  ["рюкзак", ["backpack"]],
  ["гаманц", ["wallet"]],
  ["гаман", ["wallet"]],
  ["ремін", ["belt"]],
  ["ремен", ["belt"]],
  ["пояс", ["belt"]],
  ["шарф", ["scarf"]],
  ["шапк", ["beanie", "hat"]],
  ["кепк", ["cap"]],
  ["капелюх", ["hat"]],
  ["окуляр", ["sunglasses", "glasses"]],
  ["годинник", ["watch"]],
  ["прикрас", ["jewelry", "jewellery"]],
  ["сереж", ["earring"]],
  ["кільц", ["ring"]],
  ["каблучк", ["ring"]],
  ["ланцюж", ["chain", "necklace"]],
  ["намист", ["necklace"]],
  ["рукавич", ["glove"]],
  ["аксесуар", ["accessor"]],
  ["верхн", ["outerwear"]],
  ["чорн", ["black"]],
  ["біл", ["white"]],
  ["сір", ["grey", "gray"]],
  ["червон", ["red"]],
  ["син", ["blue"]],
  ["блакит", ["blue"]],
  ["зелен", ["green"]],
  ["жовт", ["yellow"]],
  ["коричнев", ["brown"]],
  ["бежев", ["beige"]],
  ["рожев", ["pink"]],
  ["фіолетов", ["purple"]],
  ["помаранчев", ["orange"]],
  ["чоловіч", ["men"]],
  ["жіноч", ["women"]],
];

/** The keys as a query word arrives: normalised, so "й" is "и" there too. */
const UKRAINIAN_KEYS = UKRAINIAN.map(([start, english]) => [normalise(start), english] as const);

/**
 * Case and adjective endings a short Ukrainian key takes beyond two letters:
 * "білого", "сірому", "синього" — but not "білизна" or "синтетика".
 */
const UKRAINIAN_ENDINGS = new Set(
  ["ого", "ому", "ими", "ій", "ою", "ої", "ього", "ьому", "іми", "ім", "их"].map(normalise),
);

/**
 * The singular of an English plural, or null: "dresses" → "dress", "boots" →
 * "boot", "shoes" → "shoe", "tees" → "tee". "es" goes only after s, x, z,
 * ch, sh with four letters left, "s" with three, "ss" stays — so "shoes" is
 * not "sho" (Shorts), "boss" not "bos" (Boston), "hermes" not "herm".
 */
function singular(word: string): string | null {
  if (!/^\p{Script=Latin}+$/u.test(word)) return null;
  if (word.endsWith("es")) {
    const stem = word.slice(0, -2);
    if (stem.length >= 4 && /(s|x|z|ch|sh)$/.test(stem)) return stem;
  }
  if (word.endsWith("s") && !word.endsWith("ss")) {
    const stem = word.slice(0, -1);
    if (stem.length >= 3) return stem;
  }
  return null;
}

/** Shortest brand, brand word or word for a kind a typo is forgiven in — "uggs" is not "ugg". */
const FUZZY_MIN = 4;

/**
 * Words written several ways, each way as normalised (singular): one query
 * word, or two side by side, that reads as any of them is that word, and is
 * found as any of them. "t-shirt" used to be "t" and "shirt" apart, so it
 * also found every polo shirt in Tops; "tshirt" found only the 45 pieces whose
 * name holds "tshirt". `apart`: the first way's two words anywhere in the
 * text, as before, also count — "Camo Tank Tee" in Tops is a tank top, but a
 * plaid shirt in Tops is no t-shirt.
 */
type Compound = { ways: readonly string[]; apart: boolean };
const COMPOUNDS: readonly Compound[] = [
  { ways: ["t shirt", "tshirt", "tee shirt"], apart: false },
  { ways: ["flip flop", "flipflop"], apart: true },
  { ways: ["tank top", "tanktop"], apart: true },
  { ways: ["long sleeve", "longsleeve"], apart: true },
];
const COMPOUND_OF = new Map(COMPOUNDS.flatMap((c) => c.ways.map((way) => [way, c] as const)));

/**
 * Words for kinds of pieces, colours and materials, singular, as the catalogue
 * writes them: a query word one typo away from one of them also finds it in
 * the second pass ("hodie" → "hoodie", "sneekers" → "sneaker"). Shorter than
 * FUZZY_MIN they are left alone — "tee" is not "tea", "cap" not "car".
 */
const KINDS = [
  // Outerwear
  "outerwear", "jacket", "coat", "parka", "vest", "gilet", "bomber", "raincoat", "blazer", "fleece",
  "puffer", "trench", "anorak", "windbreaker",
  // Tops
  "tops", "shirt", "hoodie", "sweatshirt", "sweater", "jumper", "pullover", "cardigan", "knitwear",
  "polo", "blouse", "corset", "bralette", "sleeve", "tank", "henley", "turtleneck", "crewneck",
  // Bottoms and dresses
  "bottoms", "trousers", "pants", "jeans", "denim", "shorts", "skirt", "leggings", "joggers",
  "sweatpants", "cargo", "chino", "dress", "jumpsuit", "suit", "tracksuit", "swimwear", "underwear",
  // Footwear
  "footwear", "sneaker", "trainer", "sandal", "boot", "shoe", "clog", "loafer", "slipper", "slide",
  "heel", "mule", "pump", "oxford", "derby",
  // Accessories
  "accessories", "bag", "backpack", "tote", "wallet", "beanie", "belt", "sunglasses", "glasses",
  "watch", "scarf", "shawl", "neckwear", "glove", "socks", "jewelry", "jewellery", "necklace",
  "earring", "bracelet", "ring", "chain",
  // Colours
  "black", "white", "grey", "gray", "blue", "navy", "green", "olive", "khaki", "yellow", "brown",
  "beige", "cream", "pink", "purple", "orange", "burgundy", "silver", "gold",
  // Materials
  "leather", "suede", "cotton", "wool", "cashmere", "linen", "silk", "nylon", "velvet", "knit",
  "corduroy", "jersey",
].filter((word) => word.length >= FUZZY_MIN);

/**
 * The query cut into words, a word written several ways ("t shirt", "tee
 * shirts", "tshirt") kept as one, with the ways it may be found as.
 */
function queryWords(whole: string): { word: string; compound?: Compound }[] {
  const raw = whole.split(" ").filter(Boolean);
  const base = (word: string) => singular(word) ?? word;
  const out: { word: string; compound?: Compound }[] = [];
  for (let k = 0; k < raw.length; k++) {
    const pair = k + 1 < raw.length ? COMPOUND_OF.get(`${raw[k]} ${base(raw[k + 1])}`) : undefined;
    if (pair) {
      out.push({ word: `${raw[k]} ${raw[k + 1]}`, compound: pair });
      k++;
      continue;
    }
    const one = COMPOUND_OF.get(base(raw[k]));
    out.push(one ? { word: raw[k], compound: one } : { word: raw[k] });
  }
  return out;
}

/**
 * The words for kinds, colours and materials a query word is one typo away
 * from, none when it is one of them already (or its singular is), or is a
 * brand's own word. Each is then found as the word itself would be
 * ("trousrs" → "trousers" and "trouser").
 */
function nearKinds(word: string, brandWords: ReadonlySet<string>): string[] {
  if (word.length < FUZZY_MIN || brandWords.has(word)) return [];
  const one = singular(word);
  if (KINDS.includes(word) || (one && KINDS.includes(one))) return [];
  return KINDS.filter((kind) => oneEditApart(word, kind) || (one !== null && oneEditApart(one, kind)));
}

/**
 * The strings one query word may be found as: itself, its singular (not for
 * a brand's own word, "vans"), and the English words for a Ukrainian one.
 */
function forms(word: string, brandWords: ReadonlySet<string>): string[] {
  const out = [word];
  const one = brandWords.has(word) ? null : singular(word);
  if (one) out.push(one);
  for (const [start, english] of UKRAINIAN_KEYS) {
    if (!word.startsWith(start)) continue;
    // A short key ("біл", "син") takes only a short or adjective ending.
    const rest = word.slice(start.length);
    if (start.length > 4 || rest.length <= 2 || UKRAINIAN_ENDINGS.has(rest)) out.push(...english);
  }
  return [...new Set(out)];
}

/** Each word of every brand, kept per catalogue (the brands array is the catalogue's). */
const brandWordSets = new WeakMap<readonly string[], Set<string>>();
function brandWordsOf(brands: readonly string[]): Set<string> {
  let set = brandWordSets.get(brands);
  if (!set) {
    set = new Set();
    for (const brand of new Set(brands)) for (const part of brand.split(" ")) if (part) set.add(part);
    brandWordSets.set(brands, set);
  }
  return set;
}

/**
 * How a form is looked for in the text: at the start of a word ("boot" finds
 * "boots", "ugg" does not find "luggage"); one with a digit anywhere, as an
 * article code is ("994" finds "M994C19").
 */
function needle(form: string): string {
  return /\d/.test(form) ? form : ` ${form}`;
}

/** The whole query as it stands in a piece's text, for putting such pieces first. */
export function phraseOf(query: string): string {
  const whole = normalise(query);
  return whole ? ` ${whole} ` : "";
}

/** At most one letter added, dropped, changed, or two side by side swapped. */
export function oneEditApart(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  if (a.length === b.length) {
    if (restA.slice(1) === restB.slice(1)) return true; // changed
    return restA.length >= 2 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2); // swapped
  }
  return a.length > b.length ? restA.slice(1) === restB : restA === restB.slice(1); // added / dropped
}

/**
 * Which pieces a query matches, as a test on a piece's position. `fuzzy`
 * also lets a word, or the whole query, be one typo away from a brand, and a
 * word one typo away from a word for a kind, colour or material (KINDS).
 * Null when the query has no words.
 */
export function wordsMatcher(
  text: readonly string[],
  brands: readonly string[],
  query: string,
  fuzzy: boolean,
): ((i: number) => boolean) | null {
  const whole = normalise(query);
  const units = queryWords(whole);
  if (!units.length) return null;
  const words = units.map((unit) => unit.word);
  const brandWords = brandWordsOf(brands);
  const wordForms = units.map((unit) => (unit.compound ? [...unit.compound.ways] : forms(unit.word, brandWords)));
  const starts = (alts: string[]) => alts.map(needle);
  // A compound's two words apart, each found as a word of its own.
  const apart = units.map((unit) =>
    unit.compound?.apart ? unit.compound.ways[0].split(" ").map((part) => starts(forms(part, brandWords))) : null,
  );
  const has = (i: number, alts: string[]) => alts.some((w) => text[i].includes(w));
  const unitAt = (i: number, alts: string[], k: number) =>
    has(i, alts) || (apart[k]?.every((partAlts) => has(i, partAlts)) ?? false);
  const needed = wordForms.map(starts);
  if (!fuzzy) return (i) => needed.every((alts, k) => unitAt(i, alts, k));

  // The brands a word, or the whole query, is one typo away from.
  const near = new Set<string>();
  const nearBy = new Map<string, string[]>();
  for (const brand of new Set(brands)) {
    if (whole.length >= FUZZY_MIN && oneEditApart(whole, brand)) near.add(brand);
    for (const word of words) {
      if (word.length < FUZZY_MIN) continue;
      for (const part of brand.split(" ")) {
        if (part.length >= FUZZY_MIN && oneEditApart(word, part)) {
          nearBy.set(word, [...(nearBy.get(word) ?? []), part]);
        }
      }
    }
  }
  const fuzzyForms = units.map((unit, k) =>
    starts(
      unit.compound
        ? wordForms[k]
        : [...wordForms[k], ...(nearBy.get(unit.word) ?? []), ...nearKinds(unit.word, brandWords).flatMap((kind) => forms(kind, brandWords))],
    ),
  );
  return (i) =>
    near.has(brands[i]) || fuzzyForms.every((alts, k) => unitAt(i, alts, k));
}
