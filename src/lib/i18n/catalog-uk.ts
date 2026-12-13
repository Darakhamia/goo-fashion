/**
 * Ukrainian names for the catalogue's built-in categories and the Journal's
 * categories (G2-84). The category tree can be edited in the admin, so a label
 * missing here is shown as it is, in English, rather than blank.
 */

import { pluralUk } from "./locale";

const CATEGORY_UK: Record<string, string> = {
  // Groups
  Outerwear: "Верхній одяг",
  Tops: "Верх",
  Bottoms: "Низ",
  Dresses: "Сукні",
  Footwear: "Взуття",
  Accessories: "Аксесуари",
  // Subcategories
  Jackets: "Куртки",
  Coats: "Пальта",
  Parkas: "Парки",
  Vests: "Жилети",
  "Bomber Jackets": "Бомбери",
  Raincoats: "Дощовики",
  Blazers: "Блейзери",
  "T-Shirts": "Футболки",
  "Hoodies & Sweatshirts": "Худі та світшоти",
  Shirts: "Сорочки",
  Knitwear: "Трикотаж",
  Pants: "Штани",
  Jeans: "Джинси",
  Shorts: "Шорти",
  Skirts: "Спідниці",
  Jumpsuits: "Комбінезони",
  Sneakers: "Кросівки",
  Sandals: "Сандалі",
  Boots: "Черевики",
  Bags: "Сумки",
  Hats: "Головні убори",
  Belts: "Ремені",
  Sunglasses: "Сонцезахисні окуляри",
  Watches: "Годинники",
  // Subcategories added in the admin since (G2-110)
  Hoodies: "Худі",
  Sweatshirts: "Світшоти",
  "Long Sleeves": "Лонгсліви",
  "Polo Shirts": "Поло",
  "Tank-Tops": "Майки",
  "Tank Tops": "Майки",
  Blouses: "Блузки",
  Bralettes: "Бралети",
  Corsets: "Корсети",
  "Scarf/Shawl": "Шарфи та хустки",
  Clogs: "Сабо",
  Shoes: "Туфлі",
  Fleeces: "Фліски",
  "Track Jackets": "Олімпійки",
  // Added in the admin by 13.12 (G2-150). `npm run category:check` fails on a
  // label of the built-in or the live tree that has no name here.
  Puffers: "Пуховики",
  "Flip-Flops": "В’єтнамки",
  Neckwear: "Аксесуари на шию",
  Suits: "Костюми",
  // The catalogue filter's group for whatever has no other place
  Other: "Інше",
};

/** Whether a group or subcategory label has a Ukrainian name (G2-150). */
export function hasUkCategory(label: string): boolean {
  return ukCategory(label) !== label;
}

/** Raw category values that some products carry instead of a subcategory label. */
const VALUE_UK: Record<string, string> = {
  outerwear: "верхній одяг",
  tops: "верх",
  bottoms: "низ",
  dresses: "сукні",
  footwear: "взуття",
  accessories: "аксесуари",
  blazers: "блейзери",
  shirts: "сорочки",
  knitwear: "трикотаж",
  jeans: "джинси",
  shorts: "шорти",
  skirts: "спідниці",
  jumpsuits: "комбінезони",
  bags: "сумки",
};

/** "Boots" → "Черевики"; an unknown label comes back unchanged. */
export function ukCategory(label: string): string {
  if (CATEGORY_UK[label]) return CATEGORY_UK[label];
  const byCase = Object.keys(CATEGORY_UK).find((k) => k.toLowerCase() === label.toLowerCase());
  if (byCase) return label === label.toLowerCase() ? CATEGORY_UK[byCase].toLowerCase() : CATEGORY_UK[byCase];
  return VALUE_UK[label] ?? label;
}

const BLOG_CATEGORY_UK: Record<string, string> = {
  Trends: "Тренди",
  "Style Guide": "Гід зі стилю",
  Brands: "Бренди",
  "Smart Shopping": "Розумні покупки",
  "Product Updates": "Оновлення продукту",
  "AI Stylist": "AI-стиліст",
  Announcements: "Оголошення",
  "How-to": "Як носити",
};

/** A Journal category in Ukrainian; one not on the list stays as written. */
export function ukBlogCategory(name: string): string {
  return BLOG_CATEGORY_UK[name] ?? name;
}

/** "5 min" → "5 хв" — the post's reading time as stored. */
export function ukReadTime(readTime: string): string {
  return readTime.replace(/\bmins?\b/i, "хв");
}

// ── Filters and labels of the catalogue, product and outfit pages (G2-105) ──

const GENDER_UK: Record<string, string> = { women: "Жіноче", men: "Чоловіче", unisex: "Унісекс" };

/** "men" → "Чоловіче"; anything else comes back as it was. */
export function ukGender(gender: string): string {
  return GENDER_UK[gender.toLowerCase()] ?? gender;
}

const SEASON_UK: Record<string, string> = { spring: "Весна", summer: "Літо", autumn: "Осінь", winter: "Зима" };

/** "autumn" → "Осінь". */
export function ukSeason(season: string): string {
  return SEASON_UK[season.toLowerCase()] ?? season;
}

/** An outfit's seasons in one phrase: "Усі сезони", or "Весна, Осінь". */
export function ukSeasons(seasons: readonly string[]): string {
  return seasons.length ? seasons.map(ukSeason).join(", ") : "Усі сезони";
}

const STYLE_UK: Record<string, string> = {
  casual: "Повсякденний",
  minimal: "Мінімалізм",
  classic: "Класика",
  streetwear: "Стрітвір",
  sporty: "Спортивний",
};

/** "streetwear" → "Стрітвір"; a style not on the list stays as written. */
export function ukStyle(style: string): string {
  return STYLE_UK[style.toLowerCase()] ?? style;
}

/** "N pieces" in Ukrainian: 1 річ, 2 речі, 5 речей. */
export function ukPieces(n: number): string {
  return pluralUk(n, "річ", "речі", "речей");
}

/** "N outfits" in Ukrainian: 1 образ, 2 образи, 5 образів. */
export function ukOutfits(n: number): string {
  return pluralUk(n, "образ", "образи", "образів");
}

const COLOR_UK: Record<string, string> = {
  white: "Білий",
  multicolor: "Різнокольоровий",
  brown: "Коричневий",
  pink: "Рожевий",
  yellow: "Жовтий",
  orange: "Помаранчевий",
  grey: "Сірий",
  gray: "Сірий",
  black: "Чорний",
  green: "Зелений",
  red: "Червоний",
  violet: "Фіолетовий",
  purple: "Фіолетовий",
  blue: "Синій",
  beige: "Бежевий",
  navy: "Темно-синій",
  cream: "Кремовий",
  gold: "Золотий",
  silver: "Сріблястий",
};

/**
 * A colour filter's name ("Grey" → "Сірий"). The filters are edited in the
 * admin, so a name not on the list is shown as written. Not for a store's own
 * colour names ("25 Years/Black/Silver"): those are the product's words.
 */
export function ukColor(name: string): string {
  return COLOR_UK[name.trim().toLowerCase()] ?? name;
}

/**
 * Whether a colour is one of the basic names above. A swatch's title in the
 * builder (G2-114) shows a basic colour in the reader's language; any other
 * name is the store's own ("Eriskay grey melange") and is marked
 * `translate="no"`.
 */
export function isBasicColor(name: string): boolean {
  return name.trim().toLowerCase() in COLOR_UK;
}
