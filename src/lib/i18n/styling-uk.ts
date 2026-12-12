/**
 * "How to wear it" on the product page, in Ukrainian (G2-105). The English
 * paragraph is a template filled from the product's own fields
 * (`buildStylingNotes` in lib/seo); this is the same template in Ukrainian.
 * The material and the store's colour name are left out: they are the store's
 * English words, and the page shows them in their own rows.
 */
import type { Product } from "@/lib/types";
import { ukCategory, ukStyle } from "./catalog-uk";

/** One piece of a category, as the sentence starts: "Топ від Nike…". */
const PIECE_NOUN_UK: Record<string, string> = {
  outerwear: "Верхній одяг",
  blazers: "Блейзер",
  tops: "Топ",
  shirts: "Сорочка",
  knitwear: "Трикотаж",
  bottoms: "Штани",
  jeans: "Джинси",
  shorts: "Шорти",
  skirts: "Спідниця",
  dresses: "Сукня",
  jumpsuits: "Комбінезон",
  footwear: "Взуття",
  bags: "Сумка",
  accessories: "Аксесуар",
  swimwear: "Купальний одяг",
};

/** The Ukrainian paragraph for the categories `buildStylingNotes` paired the piece with. */
export function stylingTextUk(product: Pick<Product, "category" | "brand" | "styleKeywords">, pairWith: string[]): string {
  const noun = PIECE_NOUN_UK[product.category] ?? "Річ";
  const brand = product.brand?.trim();
  const style = product.styleKeywords?.[0];
  const lead = `${noun}${brand ? ` від ${brand}` : ""}${style ? ` у стилі «${ukStyle(style).toLowerCase()}»` : ""}.`;
  const pair = pairWith.slice(0, 2).map((c) => ukCategory(c).toLowerCase());
  const pairBit = pair.length ? ` Доповніть образ: ${pair.join(" і ")}.` : "";
  return `${lead} Легко поєднується з іншими речами гардероба.${pairBit}`;
}
