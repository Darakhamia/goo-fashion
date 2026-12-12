/**
 * Things a store sells that the catalogue has no place for: make-up, candles,
 * books, towels, figurines, underwear.
 *
 * The importer files every piece in a category, and when nothing in the name,
 * the breadcrumbs or the address names a garment it falls back to
 * "accessories". That fallback is how Caran d'Ache pencils, Burberry setting
 * powder and a Scuffers underwear pack reached Accessories (G2-113): the
 * category tree has no bucket for them, so the junk drawer took them.
 *
 * This names what such a title is. The collect report says it on the page's
 * row; with `SKIP_NOT_CATALOGUE` on, collect turns the page away instead. Whether these goods should rather get a
 * category of their own is the CEO's call (G2-113, proposal in
 * docs/wiki/catalog.md); this file only recognises them.
 *
 * It is asked only when the title names no garment at all — callers check
 * `matchCategory` first — so "Pillow Slide", "Towelling Polo" and "Mirror Lens
 * Sunglasses" never reach it.
 */
import { normalize } from "@/lib/text";

/**
 * Whether collect turns such a page away. Off: the page is imported as before
 * (into "accessories") and the collect report says what it looks like. Whether
 * these goods are hidden or get their own category — and whether underwear,
 * which is clothing, counts — is David's decision (G2-113); turn this on only
 * after his "yes".
 */
export const SKIP_NOT_CATALOGUE = false;

export type NotCatalogueKind = "beauty" | "home" | "stationery" | "book" | "collectible" | "underwear";

/**
 * Whole words, matched in the normalised title (lower case, punctuation as
 * spaces). Each list is short on purpose: a word goes in only when no garment
 * title would use it on its own. "Cream", "blush" and "rose" are colours,
 * and so is "Cocoa Powder" on an ASICS; "cup" is a World Cup; "plate" is a
 * plate carrier; "mirror" is a lens; "Book 1" is a Nike sneaker, "Toy Story"
 * a collaboration, "M-CLOCK" a New Rock boot. Quoted nicknames are dropped
 * before matching, as `matchGarment` does.
 */
const KINDS: ReadonlyArray<readonly [NotCatalogueKind, RegExp]> = [
  ["beauty", words(
    "setting powder", "refining powder", "face powder", "loose powder", "pressed powder", "mascara", "lipstick", "lipsticks", "lip veil", "lip gloss", "lip balm", "eye quad",
    "eyeshadow", "eye shadow", "eyeliner", "concealer", "highlighter", "bronzer", "nail polish",
    "parfum", "perfume", "eau de parfum", "eau de toilette", "fragrance", "cologne", "serum",
    "moisturiser", "moisturizer", "shampoo", "conditioner", "body wash", "hand cream", "skincare",
    "makeup", "make up",
    "пудра", "пудру", "тушь", "помада", "помаду", "духи", "парфюм", "парфюмерн", "крем для",
  )],
  ["home", words(
    "towel", "towels", "bath towel", "beach towel", "cushion", "cushions", "pillow", "pillows",
    "blanket", "throw blanket", "candle", "candles", "vase", "mug", "mugs", "teacups", "teacup set",
    "cup and saucer", "kettle", "trinket tray", "tray", "ashtray", "rug", "chess", "chess set",
    "backgammon", "dice", "wall plate", "plate set", "dinner plate", "tableware", "dinnerware",
    "inflatable chair", "chair", "stool", "lamp", "diffuser", "speaker", "poster",
    "полотенце", "полотенца", "подушка", "подушку", "плед", "свеча", "свечу", "ваза", "вазу",
    "кружка", "кружку", "шахматы", "нарды", "постер", "коробка для таблеток", "тарелка",
  )],
  ["stationery", words(
    "pencil", "pencils", "watercolor pencils", "pen", "pens", "notebook", "notepad", "sketchbook",
    "stationery", "карандаш", "карандаши", "блокнот",
  )],
  ["book", words("hardcover", "art book", "coffee table book", "hardcover book", "style book", "heritage book", "книга", "книгу")],
  ["collectible", words(
    "figure", "figurine", "figurines", "collectible figurine", "bearbrick", "be rbrick", "kubrick",
    "plush", "plush toy", "soft toy", "игрушка", "фигурка",
  )],
  ["underwear", words(
    "underwear", "boxers", "boxer briefs", "boxer brief", "briefs", "thong", "thongs", "bra", "bras",
    "knickers", "panties", "lingerie", "shorties", "night set", "pyjamas", "pajamas", "pyjama set",
    "pajama set", "sleepwear",
    "нижнее белье", "трусы", "бюстгальтер", "стринги", "пижама", "пижаму",
  )],
];

function words(...list: string[]): RegExp {
  const alternatives = list.map((w) => normalize(w).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(` (?:${alternatives.join("|")}) `, "u");
}

/**
 * The kind of non-catalogue goods a title names, or undefined when it names
 * none of them. Call it only for a title that names no garment.
 *
 * "Sports bra" and "bra top" are tops (Bralettes) and are not underwear here;
 * the garment dictionary already knows them, so they never get this far — the
 * guard below is for a caller that skips that check.
 */
export function notCatalogueKind(title: string): NotCatalogueKind | undefined {
  // A nickname in quotes names a colourway, not the goods: "'Pure Silver Cocoa Powder'".
  const t = normalize((title ?? "").replace(/(^|\s)(['"‘“«])[^'"‘’“”«»]*?['"’”»](?=\s|$|[,.)])/gu, "$1"));
  if (/ (?:sports? bra|bra top) /.test(t)) return undefined;
  for (const [kind, re] of KINDS) if (re.test(t)) return kind;
  return undefined;
}
