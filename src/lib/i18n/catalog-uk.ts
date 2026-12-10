/**
 * Ukrainian names for the catalogue's built-in categories and the Journal's
 * categories (G2-84). The category tree can be edited in the admin, so a label
 * missing here is shown as it is, in English, rather than blank.
 */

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
};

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
