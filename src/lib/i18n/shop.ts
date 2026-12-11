/**
 * Words the shop's cards and detail pages share (G2-105): the product card,
 * the outfit card, the product page and the outfit page. Each component reads
 * them with `useDict(SHOP)`; words only one component uses stay in its own
 * dictionary.
 */
import { defineDict, pluralUk } from "./locale";
import { formatCount } from "@/lib/price";

export const SHOP = defineDict({
  en: {
    isNew: "New",
    colors: (n: number) => `${n} colors`,
    stores: (n: number) => `${formatCount(n, "en")} stores`,
    /** What a page says where a piece has no real price (lib/price NO_PRICE_TEXT). */
    noPrice: "Price on the store's site",
    /** "Pace Tee by Nike" — a photo's alt text. */
    byBrand: (name: string, brand: string) => `${name} by ${brand}`,
    likeItem: (signedIn: boolean, liked: boolean): string => (!signedIn ? "Sign in to save item" : liked ? "Unlike item" : "Like item"),
    likeOutfit: (signedIn: boolean, liked: boolean): string => (!signedIn ? "Sign in to save outfit" : liked ? "Unlike outfit" : "Like outfit"),
    bag: (inBag: boolean): string => (inBag ? "Remove from bag" : "Add to bag"),
    aiGenerated: "AI generated",
    community: "Community",
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
    look: "Look",
    from: "From",
  },
  uk: {
    isNew: "Новинка",
    colors: (n: number) => `${n} ${pluralUk(n, "колір", "кольори", "кольорів")}`,
    stores: (n: number) => `${formatCount(n, "uk")} ${pluralUk(n, "магазин", "магазини", "магазинів")}`,
    noPrice: "Ціна на сайті магазину",
    byBrand: (name: string, brand: string) => (brand ? `${name}, ${brand}` : name),
    likeItem: (signedIn: boolean, liked: boolean) =>
      !signedIn ? "Увійдіть, щоб зберегти річ" : liked ? "Прибрати з вподобань" : "Додати до вподобань",
    likeOutfit: (signedIn: boolean, liked: boolean) =>
      !signedIn ? "Увійдіть, щоб зберегти образ" : liked ? "Прибрати з вподобань" : "Додати до вподобань",
    bag: (inBag: boolean) => (inBag ? "Прибрати з кошика" : "Додати в кошик"),
    aiGenerated: "Створено AI",
    community: "Спільнота",
    pieces: (n: number) => `${n} ${pluralUk(n, "річ", "речі", "речей")}`,
    look: "Образ",
    from: "Від",
  },
});
