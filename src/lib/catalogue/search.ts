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
 * or a colour matches its English one ("кросівки" → "sneaker"). When that
 * finds nothing, a second pass forgives one typo in a brand ("burbery",
 * "new rok").
 *
 * Shared by the browser and the server, like lib/catalogue/query: no imports
 * that are server-only.
 */
import { displayProductName } from "@/lib/product-name";
import type { Product } from "@/lib/types";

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
 * The strings one query word may be found as: itself, its singular, and the
 * English words for a Ukrainian one.
 */
function forms(word: string): string[] {
  const out = [word];
  if (word.length > 3 && word.endsWith("es")) out.push(word.slice(0, -2));
  if (word.length > 3 && word.endsWith("s")) out.push(word.slice(0, -1));
  for (const [start, english] of UKRAINIAN_KEYS) {
    // A short key ("біл", "син") takes only a short ending — "білий", "синя" —
    // or "білизна" and "синтетика" would count.
    if (word.startsWith(start) && (start.length > 4 || word.length <= start.length + 2)) out.push(...english);
  }
  return [...new Set(out)];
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

/** Shortest brand, or brand word, a typo is forgiven in — "uggs" is not "ugg". */
const FUZZY_MIN = 4;

/**
 * Which pieces a query matches, as a test on a piece's position. `fuzzy`
 * also lets a word, or the whole query, be one typo away from a brand.
 * Null when the query has no words.
 */
export function wordsMatcher(
  text: readonly string[],
  brands: readonly string[],
  query: string,
  fuzzy: boolean,
): ((i: number) => boolean) | null {
  const whole = normalise(query);
  const words = whole.split(" ").filter(Boolean);
  if (!words.length) return null;
  const wordForms = words.map(forms);

  // A word matches the start of a word in the text: "boot" finds "boots",
  // but "uggs" (→ "ugg") does not find "luggage".
  const starts = (alts: string[]) => alts.map((w) => ` ${w}`);
  const needed = wordForms.map(starts);
  if (!fuzzy) return (i) => needed.every((alts) => alts.some((w) => text[i].includes(w)));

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
  const fuzzyForms = words.map((word, k) => starts([...wordForms[k], ...(nearBy.get(word) ?? [])]));
  return (i) =>
    near.has(brands[i]) || fuzzyForms.every((alts) => alts.some((w) => text[i].includes(w)));
}
