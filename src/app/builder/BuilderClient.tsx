"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Product, ProductSwatch, StyleKeyword, Brand, Gender, Season } from "@/lib/types";
import { useLikes } from "@/lib/context/likes-context";
import { useCart } from "@/lib/context/cart-context";
import { toCartItem } from "@/lib/cart-item";
import { useAuth } from "@/lib/context/auth-context";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { piecePrice, totalUsd } from "@/lib/price";
import { shownTotal } from "@/lib/shown-total";
import { UpgradeModal, parseUpgradePrompt, type UpgradePrompt } from "@/components/upgrade/UpgradeModal";
import { StylePicker, type GenerationStyle } from "@/components/look/StylePicker";
import { LookDetailsFields, type LookDetails } from "@/components/look/LookDetailsFields";
import { LookDrawing } from "@/components/look/LookDrawing";
import { LookPhotoMenu } from "@/components/look/LookPhotoMenu";
import { generationStyleLabel } from "@/lib/look-generation";
import { suggestLookCopy } from "@/lib/suggest-look-copy";
import { downloadLookPhoto } from "@/lib/download-look-photo";
import { genderOfPieces } from "@/lib/outfit-gender";
import { displayedProduct } from "@/lib/variant-display";
import { useHoverImageCycle, ImageCycleDots, CYCLE_SLIDE_MS } from "@/lib/hooks/useHoverImageCycle";
import { useBackdropDismiss } from "@/lib/use-backdrop-dismiss";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import { StylistDrawer } from "@/components/stylist/StylistDrawer";
import { useStylist } from "@/lib/context/stylist-context";
import { loadLocalLooks, saveLocalLooks, pushLook, syncLooks, newLookId, type SavedLook } from "@/lib/looks-storage";
import { photoBackdrop } from "@/lib/image";
import { useCategoryTree } from "@/lib/hooks/useCategoryTree";
import { STANDARD_COLORS } from "@/lib/catalogue/standard-colors";
import type { CatalogueQuery } from "@/lib/catalogue/query";
import { useCataloguePages, useSettled } from "@/lib/catalogue/use-catalogue-pages";
import { CATALOG_BATCH, openingQuery, type BuilderInitial } from "./first-screen";
import { cardsByIds } from "@/lib/catalogue/fetch-pieces";
import { draftOf, readDraft, writeDraft } from "./draft";
import { STYLE_KEYWORD_LIST, normalizeStyleKeywords, styleLabel } from "@/lib/style-keywords";
import ProductImage from "@/components/product/ProductImage";
import Image from "@/components/ui/Image";
import { track } from "@/lib/analytics/track";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { isBasicColor, ukCategory, ukColor, ukGender, ukStyle } from "@/lib/i18n/catalog-uk";
import { LOOK } from "@/lib/i18n/look";
import { formatCount } from "@/lib/price";

// ── Slot definitions ─────────────────────────────────────────────────────────

type SlotId = "outerwear" | "top" | "bottom" | "shoes" | "accessories" | "accessories2";

const SLOTS = [
  { id: "outerwear"   as SlotId, label: "Outerwear",   categories: ["outerwear", "blazers"] },
  { id: "top"         as SlotId, label: "Top",         categories: ["tops", "shirts", "knitwear"] },
  { id: "bottom"      as SlotId, label: "Bottom",      categories: ["bottoms", "jeans", "shorts", "skirts", "dresses", "jumpsuits"] },
  { id: "shoes"       as SlotId, label: "Shoes",       categories: ["footwear"] },
  { id: "accessories"  as SlotId, label: "Acc 1",       categories: ["accessories", "bags", "swimwear"] },
  { id: "accessories2" as SlotId, label: "Acc 2",       categories: ["accessories", "bags", "swimwear"] },
];
const SLOT_IDS = SLOTS.map(s => s.id);

type CatalogItem = { kind: "product"; key: string; product: Product; forcedVariant?: ProductSwatch | null };

// Simplified category tabs for mobile
const MOBILE_CHIPS: Array<{ label: string; value: string | null }> = [
  { label: "All",         value: null          },
  { label: "Tops",        value: "top"         },
  { label: "Outerwear",   value: "outerwear"   },
  { label: "Bottoms",     value: "bottom"      },
  { label: "Shoes",       value: "shoes"       },
  { label: "Accessories", value: "accessories" },
];

/**
 * The builder's words (G2-112). Slot and chip names are looked up by their id,
 * so the constants above keep the English the code filters by. Piece, brand
 * and store names are the store's words and are marked `translate="no"`.
 */
const BUILDER = defineDict({
  en: {
    slot: { outerwear: "Outerwear", top: "Top", bottom: "Bottom", shoes: "Shoes", accessories: "Acc 1", accessories2: "Acc 2" } as Record<SlotId, string>,
    chip: { all: "All", top: "Tops", outerwear: "Outerwear", bottom: "Bottoms", shoes: "Shoes", accessories: "Accessories", bags: "Bags", "new-in": "New In" } as Record<string, string>,
    liked: "Liked",
    filters: "Filters",
    filter: "Filter",
    closeFilters: "Close filters",
    filtersOn: (n: number) => (n > 0 ? `Filters, ${n} on` : "Filters"),
    myLikes: "My Liked Items",
    category: "Category",
    selected: (n: number) => `${n} selected`,
    all: "All",
    allOf: (group: string) => `All ${group.toLowerCase()}`,
    viewAll: "View all",
    style: "Style",
    gender: "Gender",
    colors: "Colors",
    colour: "Colour",
    colourIs: (name: string) => `Colour: ${name}`,
    designer: "Designer",
    brand: "Brand",
    price: "Price",
    priceUpTo: "Price, up to",
    maxPrice: "Maximum price",
    showLess: "Show less",
    showMore: (n: number) => `Show ${n} more`,
    searchBrands: "Search brands…",
    searchBrandsShort: "Search brands",
    noBrands: "No brands found",
    clearFilters: "Clear filters",
    clear: "Clear",
    search: "Search products, brands, or categories...",
    sortBy: "Sort by",
    sortShort: { featured: "Featured", "new-in": "New In", "price-asc": "Price ↑", "price-desc": "Price ↓" } as Record<string, string>,
    sortLong: { featured: "Featured", "new-in": "New in", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as Record<string, string>,
    noSaved: "No saved items",
    noResultsFound: "No results found",
    endOfCatalog: "End of catalog",
    likeFirst: "Like some items first",
    tryOther: "Try a different search",
    thatsAll: "That's all we have",
    inLook: (brand: string, name: string) => `${brand} ${name}, in your look`,
    add: (brand: string, name: string) => `Add ${brand} ${name}`,
    like: (liked: boolean): string => (liked ? "Unlike" : "Like"),
    moreFailed: "Couldn't load more pieces. Check your connection.",
    moreFailedShort: "Couldn't load more.",
    loadFailed: "Couldn't load pieces. Check your connection.",
    tryAgain: "Try again",
    inThisLook: "In this look",
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
    clickToAdd: "Click to add",
    remove: (what: string) => `Remove ${what}`,
    moreColors: (n: number) => `${n} more ${n === 1 ? "color" : "colors"}`,
    total: "Total",
    copied: "Copied!",
    shareLook: "Share look",
    clearLook: "Clear look",
    added: "Added ✓",
    shop: "Shop",
    shopTheLook: "Shop the look",
    save: "Save",
    saved: "Saved",
    view: "View →",
    back: "Back",
    newLook: "New look",
    openStylist: "Open AI Stylist",
    emptyTitle: "Add pieces to build your look",
    emptyText: "Tap any piece below, or ask the AI stylist to start one for you.",
    clearAll: "Clear all",
    loading: "Loading pieces",
    noResults: "No results",
    noPieces: "No pieces",
    inBag: "In your bag · View bag",
    lookPreview: "Look preview",
    noneSelected: "No pieces selected",
    namePlaceholder: "Name your look…",
    drawing: "Drawing…",
    saving: "Saving…",
    retrySave: "Retry save",
    saveLook: "Save look",
    close: "Close",
    saveFailed: "Couldn’t save the look. Try again.",
    cancel: "Cancel",
    inTotal: (summary: string) => `${summary} in total`,
    showPieces: "Show pieces",
    showCount: (n: string, count: number) => `Show ${n} ${count === 1 ? "piece" : "pieces"}`,
    closeColour: "Close color picker",
    regenerate: "Regenerate photo",
    generate: "Generate photo",
    withoutGeneration: "Without generation",
    asCollage: "Show the pieces as a collage",
    saveAsCollage: "Save as collage",
    outfitName: (n: number) => `Outfit ${n}`,
    myLook: "My Look",
    generationFailed: "Generation failed. Try again.",
    notStored: "The photo could not be stored permanently — regenerate it later if it disappears.",
    networkError: "Network error. Check your connection.",
    // The server's words for a failed download or suggestion, as they were.
    downloadFailed: (reason: string) => reason,
    suggestFailed: (reason: string) => reason,
  },
  uk: {
    slot: { outerwear: "Верхній одяг", top: "Верх", bottom: "Низ", shoes: "Взуття", accessories: "Аксесуар 1", accessories2: "Аксесуар 2" },
    chip: { all: "Усі", top: "Верх", outerwear: "Верхній одяг", bottom: "Низ", shoes: "Взуття", accessories: "Аксесуари", bags: "Сумки", "new-in": "Новинки" },
    liked: "Вподобане",
    filters: "Фільтри",
    filter: "Фільтри",
    closeFilters: "Закрити фільтри",
    filtersOn: (n: number) => (n > 0 ? `Фільтри, увімкнено ${n}` : "Фільтри"),
    myLikes: "Моє вподобане",
    category: "Категорія",
    selected: (n: number) => `обрано ${n}`,
    all: "Усі",
    allOf: (group: string) => `Усі: ${group.toLowerCase()}`,
    viewAll: "Усі",
    style: "Стиль",
    gender: "Для кого",
    colors: "Кольори",
    colour: "Колір",
    colourIs: (name: string) => `Колір: ${name}`,
    designer: "Бренд",
    brand: "Бренд",
    price: "Ціна",
    priceUpTo: "Ціна, до",
    maxPrice: "Найвища ціна",
    showLess: "Показати менше",
    showMore: (n: number) => `Показати ще ${n}`,
    searchBrands: "Пошук брендів…",
    searchBrandsShort: "Пошук брендів",
    noBrands: "Брендів не знайдено",
    clearFilters: "Скинути фільтри",
    clear: "Скинути",
    search: "Пошук речей, брендів або категорій…",
    sortBy: "Сортування",
    sortShort: { featured: "Рекомендовані", "new-in": "Новинки", "price-asc": "Ціна ↑", "price-desc": "Ціна ↓" },
    sortLong: { featured: "Рекомендовані", "new-in": "Новинки", "price-asc": "Ціна: від низької", "price-desc": "Ціна: від високої" },
    noSaved: "Немає збережених речей",
    noResultsFound: "Нічого не знайдено",
    endOfCatalog: "Кінець каталогу",
    likeFirst: "Спершу вподобайте кілька речей",
    tryOther: "Спробуйте інший запит",
    thatsAll: "Це все, що є",
    inLook: (brand: string, name: string) => `${brand} ${name}, уже в образі`,
    add: (brand: string, name: string) => `Додати ${brand} ${name}`,
    like: (liked: boolean) => (liked ? "Прибрати з вподобань" : "Додати до вподобань"),
    moreFailed: "Не вдалося завантажити ще речі. Перевірте з’єднання.",
    moreFailedShort: "Не вдалося завантажити.",
    loadFailed: "Не вдалося завантажити речі. Перевірте з’єднання.",
    tryAgain: "Спробувати ще",
    inThisLook: "У цьому образі",
    pieces: (n: number) => `${n} ${pluralUk(n, "річ", "речі", "речей")}`,
    clickToAdd: "Натисніть, щоб додати",
    remove: (what: string) => `Прибрати ${what}`,
    moreColors: (n: number) => `Ще ${n} ${pluralUk(n, "колір", "кольори", "кольорів")}`,
    total: "Разом",
    copied: "Скопійовано!",
    shareLook: "Поділитися",
    clearLook: "Очистити",
    added: "Додано ✓",
    shop: "Купити",
    shopTheLook: "Купити образ",
    save: "Зберегти",
    saved: "Збережено",
    view: "Переглянути →",
    back: "Назад",
    newLook: "Новий образ",
    openStylist: "Відкрити AI-стиліста",
    emptyTitle: "Додайте речі, щоб зібрати образ",
    emptyText: "Торкніться будь-якої речі нижче або попросіть AI-стиліста почати за вас.",
    clearAll: "Очистити все",
    loading: "Завантаження речей",
    noResults: "Нічого не знайдено",
    noPieces: "Немає речей",
    inBag: "У кошику · Відкрити кошик",
    lookPreview: "Попередній перегляд образу",
    noneSelected: "Речі не обрано",
    namePlaceholder: "Назвіть свій образ…",
    drawing: "Малюємо…",
    saving: "Зберігаємо…",
    retrySave: "Зберегти ще раз",
    saveLook: "Зберегти образ",
    close: "Закрити",
    saveFailed: "Не вдалося зберегти образ. Спробуйте ще раз.",
    cancel: "Скасувати",
    inTotal: (summary: string) => `${summary} разом`,
    showPieces: "Показати речі",
    showCount: (n: string, count: number) => `Показати ${n} ${pluralUk(count, "річ", "речі", "речей")}`,
    closeColour: "Закрити вибір кольору",
    regenerate: "Створити фото ще раз",
    generate: "Створити фото",
    withoutGeneration: "Без генерації",
    asCollage: "Показати речі колажем",
    saveAsCollage: "Зберегти колажем",
    outfitName: (n: number) => `Образ ${n}`,
    myLook: "Мій образ",
    generationFailed: "Не вдалося створити фото. Спробуйте ще раз.",
    notStored: "Фото не вдалося зберегти назавжди — створіть його ще раз, якщо воно зникне.",
    networkError: "Помилка мережі. Перевірте з’єднання.",
    // The server answers in English; Ukrainian says it with one phrase, as My looks does (G2-116).
    downloadFailed: () => "Не вдалося завантажити фото.",
    suggestFailed: () => "Не вдалося написати назву й опис. Спробуйте ще раз.",
  },
});

// Icons for the category accordion. The tree itself is the shared one the
// admin panel edits; only the artwork is keyed by group id here.
const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  outerwear: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M5 2L2 5V7.5L4 6.5V14H12V6.5L14 7.5V5L11 2C11 2 10.2 3.5 8 3.5C5.8 3.5 5 2 5 2ZM6 2.5V7M10 2.5V7"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
  ),
  tops: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M6 2L2 5V7L4 6V14H12V6L14 7V5L10 2C10 2 9.5 4 8 4C6.5 4 6 2 6 2Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
  ),
  bottoms: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M4 2H12L13 8H9L8 14H8L7 8H3L4 2Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
      </svg>
  ),
  dresses: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M6 2H10M8 2V5M5 5C5 5 4 7 3 9C2 11 2 14 2 14H14C14 14 14 11 13 9C12 7 11 5 11 5C10.5 6 9.5 7 8 7C6.5 7 5.5 6 5 5Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
  ),
  footwear: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M2 11.5C2 11.5 4 10 7 10C9 10 10 11 11 11H13.5C13.5 11 14 11 14 12V13H2V11.5Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M7 10V7.5C7 7.5 7.5 5 10 5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
  ),
  accessories: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="3" y="6" width="10" height="8" rx="1" stroke="currentColor" strokeWidth="1.1" />
        <path d="M6 6V4.5C6 3.7 6.7 3 7.5 3H8.5C9.3 3 10 3.7 10 4.5V6" stroke="currentColor" strokeWidth="1.1" />
      </svg>
  ),
};

// ── Inline SVG icons ──────────────────────────────────────────────────────────

/**
 * Phone row cards whose photo is fetched at once rather than when it scrolls
 * into view: the three a 390 px screen shows and the next three, so the first
 * swipe finds them there. The rest of a batch waits until it is near.
 */
const ROW_EAGER_PHOTOS = 6;

/**
 * Calls `more` while `target` is within `margin` of what `root` shows.
 *
 * Re-observed whenever `count` changes, because an observer reports only a
 * change of state: a batch that still leaves the end in view (a tall screen,
 * a fast scroll) would otherwise be the last one. A layout hidden by CSS has
 * nothing in view, so it never asks for more.
 */
function useRevealMore(
  root: React.RefObject<HTMLElement | null>,
  target: React.RefObject<HTMLElement | null>,
  more: () => void,
  count: number,
  enabled: boolean,
  margin: string,
) {
  useEffect(() => {
    const el = target.current;
    if (!enabled || !el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) more(); },
      { root: root.current, rootMargin: margin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [root, target, more, count, enabled, margin]);
}

function SlotIcon({ id, size = 15 }: { id: SlotId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      {id === "outerwear" && (
        <path d="M5 2L2 5V7.5L4 6.5V14H12V6.5L14 7.5V5L11 2C11 2 10.2 3.5 8 3.5C5.8 3.5 5 2 5 2ZM6 2.5V7M10 2.5V7"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {id === "top" && (
        <path d="M6 2L2 5V7L4 6V14H12V6L14 7V5L10 2C10 2 9.5 4 8 4C6.5 4 6 2 6 2Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
      )}
      {id === "bottom" && (
        <path d="M4 2H12L13 8H9L8 14H8L7 8H3L4 2Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
      )}
      {id === "shoes" && (<>
        <path d="M2 11.5C2 11.5 4 10 7 10C9 10 10 11 11 11H13.5C13.5 11 14 11 14 12V13H2V11.5Z"
          stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M7 10V7.5C7 7.5 7.5 5 10 5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      </>)}
      {(id === "accessories" || id === "accessories2") && (<>
        <rect x="3" y="6" width="10" height="8" rx="1" stroke="currentColor" strokeWidth="1.1" />
        <path d="M6 6V4.5C6 3.7 6.7 3 7.5 3H8.5C9.3 3 10 3.7 10 4.5V6" stroke="currentColor" strokeWidth="1.1" />
      </>)}
    </svg>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

/**
 * The desktop grid's card width, for picking a resized photo: four columns of
 * the catalogue panel, 228 px on a 1280 px screen.
 */
const GRID_PHOTO_SIZES = "(min-width: 1800px) 360px, 260px";

/** The save window's look picture: the whole sheet on a phone, 46% of 860 px beside the fields. */
const LOOK_PHOTO_SIZES = "(max-width: 767px) 100vw, 400px";
/** A half of that picture, two pieces side by side. */
const LOOK_HALF_PHOTO_SIZES = "(max-width: 767px) 50vw, 200px";

/**
 * A catalogue card's photos, cycling on hover the way Browse's cards do.
 *
 * Its own component because the cycle is a hook and the cards are rendered in a
 * loop. The hover state lives on the card itself and comes in as a prop, so the
 * whole card — not just the picture — is what starts the sweep, matching Browse.
 */
function CatalogCardImages({
  images,
  alt,
  isHovered,
  resetKey,
}: {
  images: string[];
  alt: string;
  isHovered: boolean;
  resetKey: string;
}) {
  const activeIdx = useHoverImageCycle(images.length, isHovered, resetKey);
  // The photos past the first are fetched once the card is first hovered:
  // all of them at once was ~130 photos on opening the page, most never seen.
  const [hovered, setHovered] = useState(false);
  if (isHovered && !hovered) setHovered(true);

  if (!images.length) return null;

  return (
    <>
      <div
        className="absolute inset-0 flex"
        style={{
          width: `${images.length * 100}%`,
          transform: `translateX(-${(activeIdx * 100) / images.length}%)`,
          transition: `transform ${CYCLE_SLIDE_MS}ms cubic-bezier(0.4,0,0.2,1)`,
        }}
      >
        {images.map((src, i) => (
          <div key={`${src}-${i}`} className="relative overflow-hidden" style={{ width: `${100 / images.length}%`, flexShrink: 0 }}>
            {(i === 0 || hovered) && (
              <ProductImage
                src={src}
                alt={alt}
                fill
                sizes={GRID_PHOTO_SIZES}
                className="object-contain transition-transform duration-500 group-hover:scale-105"
              />
            )}
          </div>
        ))}
      </div>
      <ImageCycleDots count={images.length} activeIdx={activeIdx} />
    </>
  );
}

export default function BuilderClient({ initial }: { initial: BuilderInitial }) {
  const t = useDict(BUILDER);
  const look = useDict(LOOK);
  const { locale } = useLocale();
  const uk = locale === "uk";
  // Names of the catalogue's own words — categories, styles, genders, colours.
  const cat = (label: string) => (uk ? ukCategory(label) : label);
  const styleName = (st: string) => (uk ? ukStyle(st) : styleLabel(st));
  const genderName = (g: string) => (uk ? ukGender(g) : g.charAt(0).toUpperCase() + g.slice(1));
  const colorName = (name: string) => (uk ? ukColor(name) : name);
  // A swatch's tooltip (G2-114): a basic colour in the reader's language, a
  // store's own colour name as written and marked as a name.
  /** A colour dot: its name on hover and for screen readers, and whether it is the one shown. */
  const swatchTitle = (name: string, active: boolean) => ({
    title: colorName(name),
    "aria-label": t.colourIs(colorName(name)),
    "aria-pressed": active,
    translate: isBasicColor(name) ? undefined : ("no" as const),
  });
  /** "$2,000" by the reader's grouping, like the cards' prices. */
  const dollars = (n: number) => `$${formatCount(n, locale)}`;
  // The catalog's filter tree, as edited in the admin panel under Categories.
  const categoryTree = useCategoryTree();
  const categoryGroups = useMemo(
    () => categoryTree.map((g) => ({ ...g, icon: CATEGORY_ICONS[g.id] })),
    [categoryTree],
  );
  // ── State ────────────────────────────────────────────────────────────────
  const [selection, setSelection] = useState<Partial<Record<SlotId, Product>>>({});
  const [variantOverrides, setVariantOverrides] = useState<Partial<Record<SlotId, string>>>({});
  // Which catalogue card the pointer is on. One value for the grid rather than
  // state inside every card, and it is what starts that card's photo sweep.
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [colorImageOverrides, setColorImageOverrides] = useState<Partial<Record<SlotId, string>>>({});
  const [search, setSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState<string | null>(null);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [expandedCategoryGroups, setExpandedCategoryGroups] = useState<Set<string>>(new Set());
  const [likedOnly, setLikedOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [selectedBrands, setSelectedBrands] = useState<Brand[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedGender, setSelectedGender] = useState<Gender | null>(null);
  // The catalogue filter's styles — not the look's own, which `styleKeywords`
  // below gathers from the pieces picked.
  const [filterStyles, setFilterStyles] = useState<StyleKeyword[]>([]);
  const toggleFilterStyle = (s: StyleKeyword) =>
    setFilterStyles(prev => (prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]));
  const [brandSearch, setBrandSearch] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "new-in" | "price-asc" | "price-desc">("featured");
  const [sortDropOpen, setSortDropOpen] = useState(false);
  const sortDropRef = useRef<HTMLDivElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set(["category", "style", "price", "brand", "color", "gender", "sort"]));
  const [catalogPreviews, setCatalogPreviews] = useState<Record<string, string>>({});
  const [catalogColorPreviews, setCatalogColorPreviews] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [savingLook, setSavingLook] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [openSwatchPopup, setOpenSwatchPopup] = useState<string | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [pendingLookName, setPendingLookName] = useState("");
  // The seasons the look is for, chosen in the save dialog; none means every
  // season (lib/seasons). Kept between saves of the same session's look.
  const [lookSeasons, setLookSeasons] = useState<Season[]>([]);
  // Who the look is for. Null follows the pieces (lib/outfit-gender); a pick
  // in the save dialog holds until another look is opened.
  const [lookGenderPick, setLookGenderPick] = useState<Gender | null>(null);
  // The words and styles chosen in the save dialog: the same fields as My
  // looks → Edit info, so a look is described before it is saved, not after
  // (CEO, 2026-10-29). Seeded each time the dialog opens.
  const [lookDescription, setLookDescription] = useState("");
  const [lookStyles, setLookStyles] = useState<string[]>([]);
  const [colorPickerSlot, setColorPickerSlot] = useState<SlotId | null>(null);
  const [colorPickerProduct, setColorPickerProduct] = useState<Product | null>(null);

  const [shopAdded, setShopAdded] = useState(false);
  // The phone has no bag icon in the builder, so after "Shop" its button turns
  // into "View bag" until the look changes (G2-89). Holds the look it added.
  const [bagLookKey, setBagLookKey] = useState<string | null>(null);
  const [showAllColors, setShowAllColors] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [genderDropOpen, setGenderDropOpen] = useState(false);

  const { likedProducts, toggleProductLike } = useLikes();
  const { addManyToCart } = useCart();
  const { isLoggedIn, signUp } = useAuth();
  const { formatPrice, currency } = useCurrency();
  const toUsd = useToUsd();
  // What one piece costs on every page (lib/price, G2-82): its stores' own
  // price; a colour variant keeps its row's catalogue price.
  const priceText = (product: Product, variant?: ProductSwatch | null) => {
    const offer = piecePrice(product, variant, toUsd);
    return formatPrice(offer.amount, offer.currency);
  };
  const { isOpen: stylistOpen, toggle: toggleStylist, close: closeStylist, open: openStylist } = useStylist();
  // The onboarding wizard's question for the stylist (G2-24): `?ask=` opens the
  // stylist with it in the input, ready to send.
  const [stylistDraft, setStylistDraft] = useState<string | undefined>(undefined);
  const router = useRouter();
  const mobileScrollRef = useRef<HTMLDivElement>(null);
  const catalogScrollRef = useRef<HTMLDivElement>(null);
  const hasRestoredFromURL = useRef(false);
  // The selection as last drawn, for the draft restore that lands after a fetch.
  const selectionNow = useRef(selection);
  useEffect(() => { selectionNow.current = selection; }, [selection]);

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<UpgradePrompt | null>(null);
  const [showStylePicker, setShowStylePicker] = useState(false);
  // The style sheet opened from the save dialog's photo menu goes back to the
  // dialog when it closes, whatever was chosen — cancelling included.
  const [pickerFromDialog, setPickerFromDialog] = useState(false);
  // The photo menu over the dialog's picture, and a download running from it.
  const [photoMenu, setPhotoMenu] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Naming a look means typing in a field; a selection dragged past the panel
  // must not close it. See the hook.
  const nameBackdrop = useBackdropDismiss(() => setShowNameModal(false));
  // Keyboard and screen readers (G2-101): every sheet and dialog here takes
  // focus, keeps Tab inside, closes on Escape and hands focus back to the
  // button that opened it.
  const saveDialogRef = useRef<HTMLDivElement>(null);
  const saveSheetRef = useRef<HTMLElement>(null);
  const filtersSheetRef = useRef<HTMLElement>(null);
  const colourSheetRef = useRef<HTMLElement>(null);
  const filtersPanelRef = useRef<HTMLDivElement>(null);
  // The desktop filter column sits beside the catalogue, so Tab may leave it.
  useDialogFocus(filtersOpen, { containers: [filtersPanelRef], onEscape: () => setFiltersOpen(false), trap: false });
  useDialogFocus(showNameModal, { containers: [saveDialogRef, saveSheetRef], onEscape: () => setShowNameModal(false) });
  useDialogFocus(mobileFiltersOpen, { containers: [filtersSheetRef], onEscape: () => setMobileFiltersOpen(false) });
  useDialogFocus(!!(colorPickerSlot && colorPickerProduct), {
    containers: [colourSheetRef],
    onEscape: () => { setColorPickerSlot(null); setColorPickerProduct(null); },
  });
  // The style of the photo shown; the one being drawn is `drawingStyle`, so a
  // failed redraw does not relabel the photo it left in place.
  const [activeStyle, setActiveStyle] = useState<GenerationStyle>("mannequin");
  const [drawingStyle, setDrawingStyle] = useState<GenerationStyle | null>(null);
  // Tracks the localStorage id of the look we've already persisted in this session,
  // so repeated Generate/Save calls update the same saved look instead of creating duplicates.
  const [persistedLookId, setPersistedLookId] = useState<string | null>(null);

  useEffect(() => { track("builder_open", { editing: new URLSearchParams(window.location.search).has("editId") }); }, []);

  // Close swatch popup when clicking outside
  useEffect(() => {
    if (!openSwatchPopup) return;
    const close = () => setOpenSwatchPopup(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openSwatchPopup]);

  // Close sort dropdown when clicking outside
  useEffect(() => {
    if (!sortDropOpen) return;
    const handler = (e: MouseEvent) => {
      if (sortDropRef.current && !sortDropRef.current.contains(e.target as Node)) setSortDropOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [sortDropOpen]);

  // Reset product scroll to the start when the category changes, so each slot's
  // list begins from the top (desktop) / left (mobile) instead of carrying over
  // the previous slot's scroll position.
  useEffect(() => {
    mobileScrollRef.current?.scrollTo({ left: 0, behavior: "instant" });
    catalogScrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [catalogCategory]);

  // Reconcile this device with the account on entry: push up any look that
  // never reached the server and pull in looks created on other devices, so the
  // local cache (used for editing) stays consistent everywhere.
  useEffect(() => {
    if (!isLoggedIn) return;
    void syncLooks(true);
  }, [isLoggedIn]);

  // ── Data loading ──────────────────────────────────────────────────────────
  // ── Derived values ────────────────────────────────────────────────────────
  const styleKeywords = useMemo<StyleKeyword[]>(() =>
    Array.from(new Set(
      Object.values(selection).filter(Boolean).flatMap(p => p!.styleKeywords)
    )) as StyleKeyword[],
  [selection]);

  // Normalize each product to USD so the total is consistent across mixed currencies
  // The same pieces at the same prices the bag gets from "Shop the look".
  const totalPrice = useMemo(
    () => totalUsd(Object.values(selection).filter(Boolean) as Product[], toUsd),
    [selection, toUsd],
  );
  // What the "Total" and "Shop" buttons print: the piece rows as printed,
  // added up (G2-129) — each at the price its row shows, the picked colour's
  // when one is picked (`priceText`). `totalPrice` stays the dollar figure
  // saved with a look.
  const totalText = useMemo(
    () =>
      shownTotal(
        SLOTS.flatMap(({ id }) => {
          const p = selection[id];
          if (!p) return [];
          const variant = p.variants?.find((v) => v.id === variantOverrides[id]);
          return [piecePrice(p, variant, toUsd)];
        }),
        formatPrice,
        currency,
      ),
    [selection, variantOverrides, toUsd, formatPrice, currency],
  );

  const selectedCount = Object.values(selection).filter(Boolean).length;
  const lookKey = SLOTS.map(s => selection[s.id]?.id ?? "").join("|");
  const lookGender: Gender = lookGenderPick ?? genderOfPieces(Object.values(selection).map((p) => p?.gender));

  // ── URL persistence ───────────────────────────────────────────────────────
  const updateURL = useCallback((sel: Partial<Record<SlotId, Product>>, variants?: Partial<Record<SlotId, string>>) => {
    const url = new URL(window.location.href);
    SLOTS.forEach(({ id }) => {
      if (sel[id]) {
        url.searchParams.set(id, sel[id]!.id);
        const vid = variants?.[id];
        if (vid) url.searchParams.set(`${id}_variant`, vid);
        else url.searchParams.delete(`${id}_variant`);
      } else {
        url.searchParams.delete(id);
        url.searchParams.delete(`${id}_variant`);
      }
    });
    window.history.replaceState({}, "", url.toString());
    // The same ids as this device's draft, so a bare /builder opens the look
    // again (G2-172). Editing a saved look keeps that look, not the draft.
    if (!url.searchParams.has("editId")) writeDraft(draftOf(url.searchParams, SLOT_IDS));
  }, []);

  // The address and the draft follow the look: every piece with its colour
  // (G2-174). Written from state in one place, so adding or removing one piece
  // can no longer drop the colours of the others. Not before the look from the
  // link or the draft is back, or the first empty render would wipe them. A
  // link whose pieces could not be loaded stays as it is until the shopper
  // picks something.
  const [lookRestored, setLookRestored] = useState(false);
  const lookStarted = lookRestored || Object.values(selection).some(Boolean);
  useEffect(() => {
    if (lookStarted) updateURL(selection, variantOverrides);
  }, [lookStarted, selection, variantOverrides, updateURL]);

  // Restore selection from URL params — runs only ONCE, with the cards of the
  // pieces the link names (fetched by id, not found in a downloaded catalogue).
  // Must not re-run later or it overwrites user edits.
  useEffect(() => {
    if (hasRestoredFromURL.current) return;
    hasRestoredFromURL.current = true;
    const params = new URLSearchParams(window.location.search);
    const ask = params.get("ask")?.trim().slice(0, 1000);
    if (ask) {
      setStylistDraft(ask);
      openStylist();
      const url = new URL(window.location.href);
      url.searchParams.delete("ask");
      window.history.replaceState({}, "", url.toString());
    }
    // A bare /builder starts from this device's last look (G2-172); an address
    // that names pieces wins over it.
    const named = SLOTS.some(({ id }) => params.get(id));
    const draft = !named && !params.has("editId") ? readDraft(SLOT_IDS) : null;
    draft?.forEach((v, k) => params.set(k, v));
    const pids = SLOTS.map(({ id }) => params.get(id)).filter((pid): pid is string => Boolean(pid));
    const restore = (cards: Map<string, Product>) => restoreFromURL(params, cards, draft !== null);
    if (pids.length === 0) restore(new Map());
    else cardsByIds(pids).then(restore, () => restore(new Map()));
    // Once, on entry: re-running would overwrite the shopper's edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function restoreFromURL(params: URLSearchParams, cards: Map<string, Product>, fromDraft = false) {
    const restored: Partial<Record<SlotId, Product>> = {};
    const restoredVariants: Partial<Record<SlotId, string>> = {};
    let found = false;
    for (const { id } of SLOTS) {
      const pid = params.get(id);
      if (pid) {
        // The piece's own card first; else the card it is a colour of (handles
        // products that were regrouped after the look was saved).
        const p = cards.get(pid);
        if (p) {
          restored[id] = p;
          found = true;
          const vid = params.get(`${id}_variant`);
          if (vid) restoredVariants[id] = vid;
          else if (p.id !== pid) restoredVariants[id] = pid;
        }
      }
    }
    if (fromDraft) {
      // Into the address too (share, reload), without the pieces that are gone
      // — the effect above writes it once the look is set.
      // A piece the shopper picked while the cards loaded wins over the draft.
      if (Object.values(selectionNow.current).some(Boolean)) {
        setLookRestored(true);
        return;
      }
      setSelection(restored);
      if (Object.keys(restoredVariants).length > 0) setVariantOverrides(restoredVariants);
    } else if (found) {
      setSelection(restored);
      if (Object.keys(restoredVariants).length > 0) setVariantOverrides(restoredVariants);
      // A shared link is now this device's look (the effect above writes the
      // draft); editing a saved look is not — updateURL skips it with editId.
    }
    // A link whose pieces are all gone (or did not load) keeps its address.
    if (found || fromDraft || !SLOTS.some(({ id }) => params.get(id))) setLookRestored(true);

    // Restore generated image from the saved look so that if items are changed
    // (which calls setGeneratedImage(null)), the save will correctly clear it.
    const editId = params.get("editId");
    if (editId) {
      try {
        const existing = loadLocalLooks();
        const existing_look = existing.find(o => o.id === editId);
        if (existing_look?.generatedImage) {
          setGeneratedImage(existing_look.generatedImage);
          if (existing_look.generatedStyle) {
            setActiveStyle(existing_look.generatedStyle as "mannequin" | "flatlay" | "tryon");
          }
        }
      } catch {}
    }
  }

  // ── The right-panel catalog: a query the server answers a chunk at a time ──
  const toggleSection = (key: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  // The same colour groups the catalog filters by, from the admin's own list,
  // so a group added there shows up here too. The built-in list is the fallback
  // until the request lands.
  const [colorGroups, setColorGroups] = useState<{ id: number; name: string; hexCode: string }[]>(
    () => STANDARD_COLORS.map(c => ({ id: c.id, name: c.name, hexCode: c.hex })),
  );
  useEffect(() => {
    fetch("/api/color-groups")
      .then(r => r.json())
      .then(d => { if (Array.isArray(d) && d.length) setColorGroups(d); })
      .catch(() => {});
  }, []);
  const availableColors = useMemo(
    () => colorGroups.map(g => ({ id: g.id, name: g.name, hex: g.hexCode })),
    [colorGroups],
  );

  // "Featured" is a shuffle of its own per visit, worked out by the server
  // from this number (lib/catalogue/query). The page drew it, and answered
  // the opening query with it (page.tsx).
  const shuffleSeed = initial.seed;
  const [initialPage] = useState(() =>
    initial.page ? { query: openingQuery(initial.seed), offset: 0, page: initial.page } : null,
  );

  // The catalogue the panel shows, filtered, sorted and paged by the server
  // (G2-56). The builder used to download all of it — 17,000 pieces, 20 MB —
  // and filter it here.
  const searchSettled = useSettled(search);
  const catalogQuery = useMemo((): CatalogueQuery => {
    const colorIds = selectedColors
      .map(n => availableColors.find(c => c.name === n)?.id)
      .filter((id): id is number => id !== undefined);
    // Subcategories win; else a slot's categories, or the one category named.
    const slot = catalogCategory ? SLOTS.find(s => s.id === catalogCategory) : undefined;
    const categories = selectedSubcategories.length > 0 || !catalogCategory
      ? undefined
      : slot ? slot.categories : [catalogCategory];
    return {
      surface: "builder",
      search: searchSettled.trim() || undefined,
      subcategories: selectedSubcategories.length ? selectedSubcategories : undefined,
      categories,
      brands: selectedBrands.length ? selectedBrands : undefined,
      gender: selectedGender,
      maxPrice,
      colors: colorIds.length ? colorIds : undefined,
      colorNames: selectedColors.length ? selectedColors : undefined,
      styles: filterStyles.length ? filterStyles : undefined,
      sort: sortBy === "featured" ? undefined : sortBy,
      seed: sortBy === "featured" ? shuffleSeed : undefined,
    };
  }, [searchSettled, selectedSubcategories, catalogCategory, selectedBrands, selectedGender, maxPrice, selectedColors, availableColors, filterStyles, sortBy, shuffleSeed]);

  // The batch starts over when the list is a different list — a filter, the
  // sort or the search changed — and not when the same list is recomputed
  // (liking a card recomputes it, and would have thrown the scroll back).
  // Each layout counts for itself: the hidden one asks for nothing, and so
  // draws no more than its first batch.
  const [gridCount, setGridCount] = useState(CATALOG_BATCH);
  const [rowCount, setRowCount] = useState(CATALOG_BATCH);
  const listInputs = [catalogCategory, selectedSubcategories, search, likedOnly, maxPrice, selectedBrands, selectedColors, selectedGender, filterStyles, sortBy];
  const [prevListInputs, setPrevListInputs] = useState(listInputs);
  if (listInputs.some((v, i) => !Object.is(v, prevListInputs[i]))) {
    setPrevListInputs(listInputs);
    setGridCount(CATALOG_BATCH);
    setRowCount(CATALOG_BATCH);
  }
  const catalogue = useCataloguePages(catalogQuery, {
    chunk: CATALOG_BATCH,
    start: 0,
    end: Math.max(gridCount, rowCount),
    facets: true,
    liked: likedOnly ? likedProducts : null,
    initial: initialPage,
  });
  // The phone row tells the catalogue still loading, and failing to, from an
  // empty result (docs/wiki/design-system.md §12.12).
  const catalogStatus: "loading" | "ready" | "failed" = catalogue.failed ? "failed" : catalogue.loading ? "loading" : "ready";
  const retryCatalog = catalogue.retry;
  // Brands and count of the category asked for — not the last one's while
  // its answer is on the way.
  // A product with no brand gives an empty name: no empty button at the top of the list.
  const availableBrands = useMemo(
    () => ((catalogue.brands ?? []) as Brand[]).filter((b) => b.trim() !== ""),
    [catalogue.brands],
  );
  const catalogTotal = catalogue.total ?? 0;
  // A batch that failed below cards already shown: they stay, and a line under
  // them says so.
  // When the failed list is a new one (another category, sort or filter), the
  // cards on screen are the old list's: the error goes before them, where the
  // visitor looks, not after them (G2-139).
  const catalogKey = JSON.stringify([catalogQuery, likedOnly]);
  const [shownCatalogKey, setShownCatalogKey] = useState(catalogKey);
  if (!catalogue.stale && !catalogue.failed && !catalogue.loading && shownCatalogKey !== catalogKey) {
    setShownCatalogKey(catalogKey);
  }
  const catalogOldFailed = catalogue.failed && catalogue.items.length > 0 && shownCatalogKey !== catalogKey;
  const catalogMoreFailed = catalogue.failed && catalogue.items.length > 0 && !catalogOldFailed;
  const expandedCatalogItems = useMemo(
    (): CatalogItem[] =>
      catalogue.items.map(({ product, variantId }) => ({
        kind: "product",
        key: variantId ? `${product.id}__${variantId}` : product.id,
        product,
        forcedVariant: variantId ? product.variants?.find(v => v.id === variantId) ?? null : null,
      })),
    [catalogue.items],
  );
  const gridItems = useMemo(() => expandedCatalogItems.slice(0, gridCount), [expandedCatalogItems, gridCount]);
  const rowItems = useMemo(() => expandedCatalogItems.slice(0, rowCount), [expandedCatalogItems, rowCount]);
  const gridEndRef = useRef<HTMLDivElement>(null);
  const rowEndRef = useRef<HTMLDivElement>(null);
  const moreInGrid = useCallback(() => setGridCount((n) => n + CATALOG_BATCH), []);
  const moreInRow = useCallback(() => setRowCount((n) => n + CATALOG_BATCH), []);
  // A screen's worth ahead, so the next cards are drawn before they are reached.
  // Not again until the batch asked for has arrived from the server: the end of
  // the list stays in view meanwhile, and would keep asking for more.
  const gridMore = gridCount < catalogTotal && !catalogue.stale && gridItems.length >= gridCount;
  const rowMore = rowCount < catalogTotal && !catalogue.stale && rowItems.length >= rowCount;
  useRevealMore(catalogScrollRef, gridEndRef, moreInGrid, gridCount, gridMore, "0px 0px 900px 0px");
  useRevealMore(mobileScrollRef, rowEndRef, moreInRow, rowCount, rowMore, "0px 600px 0px 0px");

  const hasActiveFilters = maxPrice !== null || selectedBrands.length > 0 || selectedColors.length > 0 || selectedGender !== null || filterStyles.length > 0 || sortBy !== "featured" || likedOnly || catalogCategory !== null || selectedSubcategories.length > 0;
  const activeFilterCount = (maxPrice !== null ? 1 : 0) + selectedBrands.length + selectedColors.length + (selectedGender !== null ? 1 : 0) + filterStyles.length + (sortBy !== "featured" ? 1 : 0) + (likedOnly ? 1 : 0);

  // ── Actions ───────────────────────────────────────────────────────────────

  // Auto-routes product into the correct slot based on its category.
  // For multi-slot categories (accessories), fills the first empty slot; toggles off if already selected.
  const selectProduct = (product: Product) => {
    const matchingSlots = SLOTS.filter(s => s.categories.includes(product.category));
    if (matchingSlots.length === 0) return;

    // Determine target slot using current selection (before state update)
    const alreadyInSlot = matchingSlots.find(s => selection[s.id]?.id === product.id);

    if (alreadyInSlot) {
      // Toggle off
      setSelection(prev => {
        const next = { ...prev };
        delete next[alreadyInSlot.id];
        return next;
      });
      setVariantOverrides(vo => { const n = { ...vo }; delete n[alreadyInSlot.id]; return n; });
      setColorImageOverrides(co => { const n = { ...co }; delete n[alreadyInSlot.id]; return n; });
      setSaved(false);
      setGeneratedImage(null);
      return;
    }

    // Find first empty slot, or fall back to first slot
    const emptySlot = matchingSlots.find(s => !selection[s.id]) ?? matchingSlots[0];

    setSelection(prev => {
      const next = { ...prev, [emptySlot.id]: product };
      return next;
    });
    setVariantOverrides(vo => {
      const n = { ...vo };
      const previewVariantId = catalogPreviews[product.id];
      if (previewVariantId) n[emptySlot.id] = previewVariantId;
      else delete n[emptySlot.id];
      return n;
    });
    setColorImageOverrides(co => {
      const colorKey = catalogColorPreviews[product.id];
      if (colorKey) return { ...co, [emptySlot.id]: colorKey };
      const n = { ...co }; delete n[emptySlot.id]; return n;
    });
    setSaved(false);
    setGeneratedImage(null);

    // Open color picker if product has multiple color options
    const hasMultipleColors =
      Object.keys(product.colorImages ?? {}).length > 1 ||
      (product.variants?.length ?? 0) > 1;
    if (hasMultipleColors) {
      setColorPickerProduct(product);
      setColorPickerSlot(emptySlot.id);
    }
  };

  const selectVariant = (slotId: SlotId, swatch: ProductSwatch) => {
    setVariantOverrides(prev => {
      const next = { ...prev, [slotId]: swatch.id };
      return next;
    });
    setSaved(false);
  };

  // "Remove" takes its own button off the page. Focus would fall to <body>, so
  // it moves on once the look has redrawn: to the now empty slot (laptop), to
  // the next piece's "Remove", or to the empty canvas (phone) (G2-139).
  const focusAfterRemove = useRef<SlotId | null>(null);
  useEffect(() => {
    const id = focusAfterRemove.current;
    if (!id) return;
    focusAfterRemove.current = null;
    const shown = (sel: string) =>
      Array.from(document.querySelectorAll<HTMLElement>(sel)).find((el) => el.getClientRects().length > 0);
    (shown(`[data-empty-slot="${id}"]`) ?? shown("[data-remove-slot]") ?? shown("[data-empty-look]"))?.focus();
  }, [selection]);

  const clearSlot = (slotId: SlotId, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const active = typeof document === "undefined" ? null : document.activeElement;
    if (active instanceof HTMLElement && active.dataset.removeSlot === slotId) focusAfterRemove.current = slotId;
    setSelection(prev => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    setVariantOverrides(prev => { const n = { ...prev }; delete n[slotId]; return n; });
    setColorImageOverrides(prev => { const n = { ...prev }; delete n[slotId]; return n; });
    setGeneratedImage(null);
  };

  const clearAll = () => {
    setSelection({});
    setVariantOverrides({});
    setColorImageOverrides({});
    setSaved(false);
    setGeneratedImage(null);
  };

  const clearFilters = () => {
    setMaxPrice(null);
    setSelectedBrands([]);
    setSelectedColors([]);
    setSelectedGender(null);
    setFilterStyles([]);
    setBrandSearch("");
    setSortBy("featured");
    setLikedOnly(false);
    setCatalogCategory(null);
    setSelectedSubcategories([]);
  };

  const shopTheLook = () => {
    const pieces = Object.values(selection).filter(Boolean) as Product[];
    if (pieces.length === 0) return;
    addManyToCart(pieces.map(p => toCartItem(p, {}, toUsd)));
    setBagLookKey(lookKey);
    setShopAdded(true);
    setTimeout(() => setShopAdded(false), 2000);
  };

  const shareOutfit = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  // Shared persistence helper — used by Save button and post-generation auto-save.
  // If editId (URL) or persistedLookId (session) matches an existing look, updates it.
  // Otherwise creates a new look and remembers its id so future calls reuse it.
  const persistLook = async (extra: { generatedImage?: string | null; generatedStyle?: string; name?: string; description?: string; styleKeywords?: StyleKeyword[]; seasons?: Season[]; gender?: Gender } = {}): Promise<boolean> => {
    const urlEditId = new URLSearchParams(window.location.search).get("editId");
    const targetId = urlEditId || persistedLookId;
    const pieces = Object.entries(selection)
      .filter(([, p]) => p != null)
      .map(([slot, p]) => {
        const variantId = variantOverrides[slot as SlotId];
        const activeVariant = variantId ? p!.variants?.find(v => v.id === variantId) : null;
        const shown = displayedProduct(p!, { variant: activeVariant });
        // The variant's name, not the row the look started from — this is what
        // the saved look and its share page then show.
        return { slot, productId: p!.id, variantId: variantId ?? null, imageUrl: shown.imageUrl, name: shown.name };
      });
    try {
      const existing: Record<string, unknown>[] = loadLocalLooks() as unknown as Record<string, unknown>[];
      let updated;
      let savedId: string;
      if (targetId && existing.some((o) => o.id === targetId)) {
        savedId = targetId;
        const existingLook = existing.find((o) => o.id === targetId) as Record<string, unknown> | undefined;

        // When editing, preserve existing pieces for slots that are still in the URL
        // (user hasn't explicitly removed them) but couldn't be restored from the catalog.
        // URL is the source of truth for intended slots — clearSlot() removes a slot from URL.
        const urlParams = new URLSearchParams(window.location.search);
        const urlSlots = new Set<string>(SLOTS.filter(s => urlParams.has(s.id)).map(s => s.id));
        const currentSlots = new Set(pieces.map(p => p.slot));
        const existingPieces = (existingLook?.pieces as typeof pieces | undefined) ?? [];
        const orphanedPieces = existingPieces.filter(
          p => urlSlots.has(p.slot) && !currentSlots.has(p.slot)
        );
        const mergedPieces = [...pieces, ...orphanedPieces];

        updated = existing.map((o) =>
          o.id === targetId
            ? {
                ...o,
                pieces: mergedPieces,
                totalPrice,
                styleKeywords: extra.styleKeywords ?? styleKeywords,
                ...(extra.name !== undefined && { name: extra.name }),
                ...(extra.description !== undefined && { description: extra.description }),
                ...(extra.seasons !== undefined && { seasons: extra.seasons }),
                ...(extra.gender !== undefined && { gender: extra.gender }),
                // null explicitly clears the stored image; undefined means "don't touch"
                ...(extra.generatedImage !== undefined && { generatedImage: extra.generatedImage ?? null }),
                ...(extra.generatedStyle !== undefined && { generatedStyle: extra.generatedStyle }),
              }
            : o
        );
      } else {
        // Reuse targetId (editId) so we upsert the correct Supabase record.
        // New looks get a UUID so two users can never mint the same id (which
        // the API rejects with 409, silently dropping the save).
        savedId = targetId || newLookId();
        const outfit = {
          id: savedId,
          savedAt: new Date().toISOString(),
          name: extra.name || t.outfitName(existing.length + 1),
          ...(extra.description && { description: extra.description }),
          ...(extra.seasons?.length && { seasons: extra.seasons }),
          ...(extra.gender && { gender: extra.gender }),
          pieces,
          totalPrice,
          styleKeywords: extra.styleKeywords ?? styleKeywords,
          ...(extra.generatedImage && { generatedImage: extra.generatedImage }),
          ...(extra.generatedStyle && { generatedStyle: extra.generatedStyle }),
        };
        // Replace any stale entry with the same id, then prepend
        updated = [outfit, ...existing.filter((o) => o.id !== savedId)].slice(0, 50);
      }
      saveLocalLooks(updated as unknown as SavedLook[]);
      setPersistedLookId(savedId);

      // Write to the account. We AWAIT the server confirmation so the look is
      // guaranteed in the shared database before the caller navigates away —
      // this is what was failing on mobile, where the fire-and-forget request
      // was killed when the page was backgrounded mid-navigation.
      if (isLoggedIn) {
        const look = (updated as unknown as SavedLook[]).find((o) => o.id === savedId);
        if (look) return (await pushLook(look)).ok;
      }
      return true;
    } catch {
      return false;
    }
  };

  const saveOutfit = () => {
    // A guest is asked to sign up — the look stays in the address (G2-24).
    if (!isLoggedIn) { signUp("save-look"); return; }
    try {
      const urlEditId = new URLSearchParams(window.location.search).get("editId");
      const existing = loadLocalLooks();
      const existingLook = urlEditId ? existing.find(o => o.id === urlEditId) : null;
      setPendingLookName(existingLook?.name || t.outfitName(existing.length + 1));
      // A look opened from My looks keeps its words, styles and seasons; a new
      // one starts with the styles its pieces carry, as it was always saved.
      setLookDescription(existingLook?.description ?? "");
      setLookStyles(existingLook?.styleKeywords?.length ? existingLook.styleKeywords : styleKeywords);
      if (existingLook) {
        setLookSeasons(existingLook.seasons ?? []);
        setLookGenderPick(existingLook.gender ?? null);
      }
    } catch {
      setPendingLookName("Outfit 1");
      setLookDescription("");
      setLookStyles(styleKeywords);
    }
    setPhotoError(null);
    setGenerateError(null);
    setShowStylePicker(true);
  };

  /** The dialog's fields as one value, for the shared LookDetailsFields. */
  const lookDetails: LookDetails = {
    name: pendingLookName,
    description: lookDescription,
    styleKeywords: lookStyles,
    seasons: lookSeasons,
    gender: lookGender,
  };
  const setLookDetails = (next: LookDetails) => {
    setPendingLookName(next.name);
    setLookDescription(next.description);
    setLookStyles(next.styleKeywords);
    setLookSeasons(next.seasons);
    if (next.gender !== lookGender) setLookGenderPick(next.gender);
  };

  /**
   * Name and description from the site's copywriter — the studio's own
   * (lib/suggest-look-copy) — for the look as the dialog has it: the colours
   * picked, the styles, seasons and "For" chosen. It was a template of brands,
   * style and price (CEO, 2026-10-31).
   */
  const suggestCopy = async (): Promise<string | null> => {
    const productIds = SLOTS
      .filter(s => selection[s.id] != null)
      .map(s => variantOverrides[s.id] || selection[s.id]!.id);
    const result = await suggestLookCopy({
      productIds,
      name: pendingLookName,
      description: lookDescription,
      styleKeywords: lookStyles,
      seasons: lookSeasons,
      gender: lookGender,
    });
    if ("error" in result) return t.suggestFailed(result.error);
    setPendingLookName(result.name);
    setLookDescription(result.description);
    return null;
  };

  /** The photo menu's "Regenerate photo": back to the style sheet, then back here. */
  const reopenStylePicker = () => {
    setPhotoMenu(false);
    setPhotoError(null);
    setPickerFromDialog(true);
    setShowNameModal(false);
    setShowStylePicker(true);
  };

  const downloadPhoto = async () => {
    if (!generatedImage || downloading) return;
    setDownloading(true);
    setPhotoError(null);
    const failed = await downloadLookPhoto(generatedImage);
    if (failed) setPhotoError(t.downloadFailed(failed));
    else setPhotoMenu(false);
    setDownloading(false);
  };

  const handleMobileSave = () => {
    saveOutfit();
  };

  const confirmSave = async () => {
    if (savingLook) return;
    setSavingLook(true);
    setSaveFailed(false);
    const ok = await persistLook({
      name: pendingLookName.trim() || t.myLook,
      // Empty clears it: the dialog showed the look's description to edit.
      description: lookDescription.trim(),
      styleKeywords: normalizeStyleKeywords(lookStyles),
      generatedImage: generatedImage,
      ...(generatedImage && { generatedStyle: activeStyle }),
      seasons: lookSeasons,
      gender: lookGender,
    });
    setSavingLook(false);
    if (!ok) { setSaveFailed(true); return; } // keep modal open so the save isn't silently lost
    track("save_outfit", { source: "builder", withImage: Boolean(generatedImage) });
    setSaved(true);
    setShowNameModal(false);
    router.push("/saved?tab=looks");
  };

  // ── Nano Banana 2 generation via Replicate ────────────────────────────────
  // Drawn while the save dialog is open: the dialog shows the animation over
  // the picture (LookDrawing) and the fields stay editable meanwhile. The old
  // photo stays until the new one arrives, and stays if it does not.
  const generateOutfit = async (style: GenerationStyle, photoUri?: string) => {
    if (generating) return;
    setDrawingStyle(style);
    setGenerating(true);
    setGenerateError(null);
    track("generate_start", { source: "builder", style });

    const pieces = Object.entries(selection)
      .filter(([, p]) => p != null)
      .map(([slot, p]) => {
        // Respect the active color variant so the generation sees the right image and color name
        const variantId = variantOverrides[slot as SlotId];
        const activeVariant = variantId ? p!.variants?.find(v => v.id === variantId) : null;
        return {
          slot,
          name: p!.name,
          brand: p!.brand,
          category: p!.category,
          material: p!.material,
          colors: p!.colors,
          colorName: activeVariant?.colorName ?? undefined,
          styleKeywords: p!.styleKeywords,
          imageUrl: activeVariant?.imageUrl ?? p!.imageUrl,
        };
      });

    try {
      const res = await fetch("/api/generate-outfit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pieces,
          style,
          ...(style === "tryon" && photoUri ? { userPhotoDataUri: photoUri } : {}),
        }),
      });

      const upgrade = await parseUpgradePrompt(res);
      if (upgrade) {
        track("generate_error", { source: "builder", reason: "plan" });
        setUpgradePrompt(upgrade);
        return;
      }

      const json = await res.json();
      if (!res.ok) {
        track("generate_error", { source: "builder", reason: "failed" });
        setGenerateError(look.photoError(json.code, json.error) ?? t.generationFailed);
      } else {
        track("generate_success", { source: "builder", style });
        setGeneratedImage(json.imageUrl);
        setActiveStyle(style);
        // Auto-save the look (with its generated image) to the account right away
        // so it's persisted to the database the moment it's created — no second
        // save, refresh, or re-login needed for it to show on other devices.
        void persistLook({ generatedImage: json.imageUrl, generatedStyle: style });
        setSaved(true);
        // `persisted: false`: Replicate's temporary copy, gone within the hour.
        if (json.persisted === false) {
          setGenerateError(t.notStored);
        }
      }
    } catch {
      track("generate_error", { source: "builder", reason: "network" });
      setGenerateError(t.networkError);
    } finally {
      setGenerating(false);
      setDrawingStyle(null);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="h-[calc(100dvh-56px-env(safe-area-inset-bottom))] md:h-[calc(100vh-64px)] flex flex-col overflow-hidden">


      {/* ─────────────────────────────────────────────────────────────────────
          3-COLUMN BODY
          relative wrapper bounds the AI drawer overlay
      ───────────────────────────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {/* ── DESKTOP LAYOUT: hidden md:flex flex-col ──────────────────────── */}
        <div className="hidden md:flex md:flex-col md:h-full">
          {/* The page's heading for screen readers: the phone layout shows it
              in its header, the desktop has none on screen (G2-120, axe). */}
          <h1 className="sr-only">
            {persistedLookId && pendingLookName.trim() ? pendingLookName.trim() : t.newLook}
          </h1>

          {/* 3 panels row */}
          <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* ── FILTERS PANEL: slides in from left (280px) ────────────────── */}
          <div
            className="shrink-0 border-r border-[var(--border)] bg-[var(--background)] overflow-hidden transition-[width] duration-200 flex flex-col"
            id="builder-filters-panel"
            ref={filtersPanelRef}
            style={{ width: filtersOpen ? 280 : 0 }}
            inert={!filtersOpen}
          >
            <div className="w-[280px] flex flex-col h-full">

              {/* Header — h-[60px] aligns with center-panel search bar */}
              <div className="flex items-center justify-between px-5 h-[60px] border-b border-[var(--border)] shrink-0">
                <p className="text-[11px] tracking-[0.18em] uppercase font-black text-[var(--foreground)]" style={{ textShadow: "0 0 14px rgba(255,255,255,0.3)" }}>{t.filters}</p>
                <button
                  onClick={() => setFiltersOpen(false)}
                  aria-label={t.closeFilters}
                  className="p-1.5 -mr-1.5 rounded-full bg-[var(--surface)] flex items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
                >
                  <svg width="12" height="12" viewBox="0 0 13 13" fill="none">
                    <path d="M1 1L12 12M12 1L1 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {/* Scrollable content */}
              <div className="flex-1 overflow-y-auto">

              {/* MY LIKED ITEMS — Browse row style */}
              <div className="border-b border-[var(--border)] px-5 py-4">
                <button
                  onClick={() => { setLikedOnly(v => !v); if (!likedOnly) setCatalogCategory(null); }}
                  aria-pressed={likedOnly}
                  className="w-full flex items-center justify-between group"
                >
                  <span className="flex items-center gap-2.5">
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="shrink-0">
                      <path d="M8 13.5C8 13.5 2 9.5 2 5.5C2 3.567 3.567 2 5.5 2C6.695 2 7.739 2.6 8.368 3.531C8.997 2.6 10.041 2 11.236 2C13.169 2 14.736 3.567 14.736 5.5C14.736 9.5 8 13.5 8 13.5Z" stroke="currentColor" strokeWidth="1.5" fill={likedOnly ? "currentColor" : "none"} />
                    </svg>
                    <span className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)]" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.myLikes}</span>
                  </span>
                  <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${likedOnly ? "rotate-180" : ""}`}>
                    <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              {/* CATEGORY */}
              <div className="border-b border-[var(--border)] px-5 py-4">
                <button onClick={() => toggleSection("category")} aria-expanded={!collapsedSections.has("category")} className="w-full flex items-center justify-between group">
                  <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
                    {t.category}{(selectedSubcategories.length > 0 || catalogCategory) && <span className="ml-2 text-[9px] font-semibold opacity-60">{selectedSubcategories.length === 1 ? `— ${cat(selectedSubcategories[0])}` : selectedSubcategories.length > 1 ? `— ${t.selected(selectedSubcategories.length)}` : ""}</span>}
                  </p>
                  <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${collapsedSections.has("category") ? "" : "rotate-180"}`}>
                    <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {!collapsedSections.has("category") && (
                  <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
                    <button
                      onClick={() => { setCatalogCategory(null); setSelectedSubcategories([]); }}
                      aria-pressed={selectedSubcategories.length === 0 && !catalogCategory}
                      className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[var(--surface)] transition-colors"
                    >
                      <span className={`text-[14px] font-bold ${selectedSubcategories.length === 0 && !catalogCategory ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{t.all}</span>
                      {selectedSubcategories.length === 0 && !catalogCategory && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                          <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                    {categoryGroups.map(group => {
                      const grpOpen = expandedCategoryGroups.has(group.id);
                      const grpLabels = group.items.map(i => i.label);
                      const grpActive = grpLabels.some(l => selectedSubcategories.includes(l));
                      const grpViewAllChecked = grpLabels.every(l => selectedSubcategories.includes(l));
                      return (
                        <div key={group.id} className="border-t border-[var(--border)]">
                          <button
                            onClick={() => setExpandedCategoryGroups(prev => {
                              const next = new Set(prev);
                              next.has(group.id) ? next.delete(group.id) : next.add(group.id);
                              return next;
                            })}
                            aria-expanded={grpOpen}
                            className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--surface)] transition-colors"
                          >
                            <span className={`shrink-0 text-base ${grpActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{group.icon}</span>
                            <span className={`flex-1 text-left text-[14px] font-bold ${grpActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{cat(group.label)}</span>
                            <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] opacity-50 transition-transform duration-200 ${grpOpen ? "rotate-180" : ""}`}>
                              <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </button>
                          {grpOpen && (
                            <>
                              <button
                                onClick={() => {
                                  setCatalogCategory(null);
                                  setSelectedSubcategories(prev =>
                                    grpViewAllChecked
                                      ? prev.filter(l => !grpLabels.includes(l))
                                      : [...new Set([...prev, ...grpLabels])]
                                  );
                                }}
                                aria-pressed={grpViewAllChecked}
                                className="w-full flex items-center justify-between pl-6 pr-4 py-2.5 hover:bg-[var(--surface)] transition-colors"
                              >
                                <span className={`text-[13px] font-black tracking-wide uppercase ${grpViewAllChecked ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{t.viewAll}</span>
                                <div className="shrink-0 flex items-center justify-center border-2 transition-colors" style={{ width: 20, height: 20, borderRadius: "50%", background: grpViewAllChecked ? "var(--foreground)" : "transparent", borderColor: grpViewAllChecked ? "var(--foreground)" : "rgba(255,255,255,0.2)" }}>
                                  {grpViewAllChecked && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                                </div>
                              </button>
                              {group.items.map(item => {
                                const isChk = selectedSubcategories.includes(item.label);
                                return (
                                  <button
                                    key={item.label}
                                    onClick={() => { setCatalogCategory(null); setSelectedSubcategories(prev => isChk ? prev.filter(l => l !== item.label) : [...prev, item.label]); }}
                                    aria-pressed={isChk}
                                    className={`w-full flex items-center justify-between pl-6 pr-4 py-2.5 hover:bg-[var(--surface)] transition-colors ${isChk ? "bg-[var(--surface)]" : ""}`}
                                  >
                                    <span className={`text-[14px] font-semibold transition-opacity ${isChk ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-60"}`}>{cat(item.label)}</span>
                                    <div className="shrink-0 flex items-center justify-center border-2 transition-colors" style={{ width: 20, height: 20, borderRadius: "50%", background: isChk ? "var(--foreground)" : "transparent", borderColor: isChk ? "var(--foreground)" : "rgba(255,255,255,0.2)" }}>
                                      {isChk && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                                    </div>
                                  </button>
                                );
                              })}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* STYLE */}
              <div className="border-b border-[var(--border)] px-5 py-4">
                <button onClick={() => toggleSection("style")} aria-expanded={!collapsedSections.has("style")} className="w-full flex items-center justify-between group">
                  <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
                    {t.style}{filterStyles.length > 0 && <span className="ml-2 text-[9px] font-semibold opacity-60 normal-case">— {filterStyles.length === 1 ? styleName(filterStyles[0]) : t.selected(filterStyles.length)}</span>}
                  </p>
                  <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${collapsedSections.has("style") ? "" : "rotate-180"}`}>
                    <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {!collapsedSections.has("style") && (
                  <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
                    <button
                      onClick={() => setFilterStyles([])}
                      aria-pressed={filterStyles.length === 0}
                      className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[var(--surface)] transition-colors"
                    >
                      <span className={`text-[14px] font-bold ${filterStyles.length === 0 ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{t.all}</span>
                      {filterStyles.length === 0 && (
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                          <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                    {STYLE_KEYWORD_LIST.map(st => {
                      const isChk = filterStyles.includes(st);
                      return (
                        <button
                          key={st}
                          onClick={() => toggleFilterStyle(st)}
                          aria-pressed={isChk}
                          className="w-full flex items-center justify-between px-4 py-3.5 border-t border-[var(--border)] hover:bg-[var(--surface)] transition-colors"
                        >
                          <span className={`text-[14px] font-bold ${isChk ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{styleName(st)}</span>
                          <div className="shrink-0 flex items-center justify-center border-2 transition-colors" style={{ width: 20, height: 20, borderRadius: "50%", background: isChk ? "var(--foreground)" : "transparent", borderColor: isChk ? "var(--foreground)" : "var(--border-strong)" }}>
                            {isChk && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* GENDER */}
              <div className="border-b border-[var(--border)] px-5 py-4">
                <button onClick={() => setGenderDropOpen(v => !v)} aria-expanded={genderDropOpen} className="w-full flex items-center justify-between group">
                  <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
                    {t.gender}{selectedGender !== null && <span className="ml-2 text-[9px] font-semibold opacity-60">— {genderName(selectedGender)}</span>}
                  </p>
                  <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${genderDropOpen ? "rotate-180" : ""}`}>
                    <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {genderDropOpen && (
                  <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
                    {([null, "men", "women", "unisex"] as (typeof selectedGender)[]).map(g => {
                      const label = g === null ? t.all : genderName(g);
                      const isActive = selectedGender === g;
                      return (
                        <button
                          key={label}
                          onClick={() => { setSelectedGender(g); setGenderDropOpen(false); }}
                          aria-pressed={isActive}
                          className={`w-full flex items-center justify-between px-4 py-3.5 transition-colors hover:bg-[var(--surface)] ${g !== null ? "border-t border-[var(--border)]" : ""}`}
                        >
                          <span className={`text-[14px] font-bold ${isActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{label}</span>
                          {isActive && (
                            <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                              <path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* COLORS */}
              <div className="border-b border-[var(--border)] px-5 py-4">
                <button onClick={() => toggleSection("color")} aria-expanded={!collapsedSections.has("color")} className="w-full flex items-center justify-between group">
                  <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.colors}</p>
                  <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${collapsedSections.has("color") ? "" : "rotate-180"}`}>
                    <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {!collapsedSections.has("color") && (<>
                <div className="flex flex-wrap gap-2.5 mt-3">
                  {(showAllColors ? availableColors : availableColors.slice(0, 6)).map(({ name, hex }) => {
                    const isActive = selectedColors.includes(name);
                    return (
                      <button
                        key={name}
                        title={colorName(name)}
                        aria-label={colorName(name)}
                        aria-pressed={isActive}
                        onClick={() => setSelectedColors(prev => isActive ? prev.filter(c => c !== name) : [...prev, name])}
                        className={`w-9 h-9 rounded-full cursor-pointer transition-[transform,opacity] ${isActive ? "scale-110" : "opacity-70 hover:opacity-100 hover:scale-105"}`}
                        style={{
                          background: hex === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : hex,
                          boxShadow: isActive
                            ? "0 0 0 2px var(--background), 0 0 0 3.5px var(--foreground)"
                            : "inset 0 0 0 1px rgba(0,0,0,0.18), 0 0 0 1px rgba(255,255,255,0.06)",
                        }}
                      />
                    );
                  })}
                </div>
                {availableColors.length > 6 && (
                  <button
                    onClick={() => setShowAllColors(v => !v)}
                    className="mt-2 text-[12px] font-semibold text-[var(--foreground)] opacity-50 hover:opacity-100 transition-opacity underline underline-offset-2"
                  >
                    {showAllColors ? t.showLess : t.showMore(availableColors.length - 6)}
                  </button>
                )}
                </>)}
              </div>

              {/* DESIGNER */}
              {availableBrands.length > 0 && (
                <div className="border-b border-[var(--border)] px-5 py-4">
                  <button onClick={() => toggleSection("brand")} aria-expanded={!collapsedSections.has("brand")} className="w-full flex items-center justify-between group">
                    <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.designer}</p>
                    <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${collapsedSections.has("brand") ? "" : "rotate-180"}`}>
                      <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {!collapsedSections.has("brand") && (<>
                  {/* Brand search */}
                  <div className="relative mb-3 mt-3">
                    <input
                      type="text"
                      value={brandSearch}
                      onChange={e => setBrandSearch(e.target.value)}
                      placeholder={t.searchBrands}
                      aria-label={t.searchBrandsShort}
                      className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2.5 text-[13px] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] outline-none focus:border-[var(--border-strong)] transition-colors"
                    />
                    {brandSearch && (
                      <button
                        onClick={() => setBrandSearch("")}
                        aria-label={t.clear}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)] hover:text-[var(--foreground)]"
                      >
                        <svg width="8" height="8" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                          <path d="M1 1L9 9M9 1L1 9" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {/* Brand list — circular checkboxes like Browse */}
                  <div className="flex flex-col gap-0.5">
                    {availableBrands
                      .filter(b => !brandSearch || b.toLowerCase().includes(brandSearch.toLowerCase()))
                      .slice(0, showAllBrands ? undefined : 8)
                      .map(brand => {
                        const isActive = selectedBrands.includes(brand);
                        return (
                          <button
                            key={brand}
                            onClick={() => setSelectedBrands(prev => isActive ? prev.filter(b => b !== brand) : [...prev, brand])}
                            aria-pressed={isActive}
                            className="w-full flex items-center justify-between px-1 py-2.5 hover:bg-[var(--surface)] rounded-lg transition-colors"
                          >
                            <span className={`text-[13px] truncate text-left font-semibold ${isActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-55"}`} translate="no">
                              {brand}
                            </span>
                            <div className="shrink-0 flex items-center justify-center border transition-colors ml-2" style={{ width: 18, height: 18, borderRadius: "50%", background: isActive ? "var(--foreground)" : "transparent", borderColor: isActive ? "var(--foreground)" : "var(--border-strong)" }}>
                              {isActive && <svg width="9" height="7" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                            </div>
                          </button>
                        );
                      })}
                    {availableBrands.filter(b => !brandSearch || b.toLowerCase().includes(brandSearch.toLowerCase())).length === 0 && (
                      <p className="px-1 py-2 text-[13px] text-[var(--foreground)] opacity-40">{t.noBrands}</p>
                    )}
                  </div>
                  {/* Show more brands */}
                  {availableBrands.filter(b => !brandSearch || b.toLowerCase().includes(brandSearch.toLowerCase())).length > 8 && (
                    <button
                      onClick={() => setShowAllBrands(v => !v)}
                      className="mt-2 text-[12px] font-semibold text-[var(--foreground)] opacity-50 hover:opacity-100 transition-opacity underline underline-offset-2"
                    >
                      {showAllBrands
                        ? t.showLess
                        : t.showMore(availableBrands.filter(b => !brandSearch || b.toLowerCase().includes(brandSearch.toLowerCase())).length - 8)}
                    </button>
                  )}
                  </>)}
                </div>
              )}

              {/* PRICE */}
              <div className="border-b border-[var(--border)] px-5 py-4">
                <button onClick={() => toggleSection("price")} aria-expanded={!collapsedSections.has("price")} className="w-full flex items-center justify-between group">
                  <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
                    {t.price}{maxPrice !== null && maxPrice < 2000 && <span className="ml-2 text-[10px] font-semibold opacity-60">{`— < ${dollars(maxPrice)}`}</span>}
                  </p>
                  <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${collapsedSections.has("price") ? "" : "rotate-180"}`}>
                    <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                {!collapsedSections.has("price") && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[12px] font-semibold text-[var(--foreground)] opacity-40">$0</span>
                      <span className="text-[13px] font-bold text-[var(--foreground)]">
                        {maxPrice !== null && maxPrice < 2000 ? dollars(maxPrice) : `${dollars(2000)}+`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2000}
                      step={50}
                      value={maxPrice ?? 2000}
                      onChange={e => {
                        const val = Number(e.target.value);
                        setMaxPrice(val >= 2000 ? null : val === 0 ? 1 : val);
                      }}
                      aria-label={t.maxPrice}
                      className="w-full cursor-pointer mb-3"
                      style={{ accentColor: "var(--foreground)" }}
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {([
                        { label: t.all, max: null },
                        { label: "< $200", max: 200 },
                        { label: "< $500", max: 500 },
                        { label: "< $1k", max: 1000 },
                        { label: "< $2k", max: 2000 },
                      ] as Array<{ label: string; max: number | null }>).map(({ label, max }) => (
                        <button
                          key={label}
                          onClick={() => setMaxPrice(maxPrice === max ? null : max)}
                          aria-pressed={maxPrice === max}
                          className={`px-3.5 py-1.5 rounded-full border text-[12px] font-bold transition-colors ${
                            maxPrice === max
                              ? "bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)]"
                              : "border-[var(--border-strong)] text-[var(--foreground-muted)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Clear filters button — shown when active */}
              {hasActiveFilters && (
                <div className="px-5 py-4">
                  <button
                    onClick={clearFilters}
                    className="w-full mt-3 py-2 rounded-lg border border-[var(--border-strong)] text-[10px] tracking-[0.12em] uppercase font-bold text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--foreground)] transition-colors"
                  >
                    {t.clearFilters}
                  </button>
                </div>
              )}

              </div>{/* end scrollable content */}

            </div>
          </div>

          {/* ── CENTER PANEL: Search + chips + product grid (flex-1) ─────── */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[var(--background)]">

            {/* Search bar — h-[60px] aligns with left-panel row 1 */}
            <div className="shrink-0 px-4 h-[60px] border-b border-[var(--border)] flex items-center">
              <div className="relative w-full">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)] pointer-events-none">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M10 10L13 13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={t.search}
                  className="w-full h-10 bg-[var(--surface)] rounded-xl border border-[var(--border)] focus:border-[var(--border-strong)] outline-none pl-10 pr-8 text-sm text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] transition-colors"
                />
                {search && (
                  <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)] hover:text-[var(--foreground)] transition-colors">
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                      <path d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* Category chips + sort/filter row — h-[50px] aligns with left-panel row 2 */}
            <div className="shrink-0 px-4 h-[50px] border-b border-[var(--border)] flex items-center justify-between gap-4">
              {/* Filter pill — sits in front of the All chip, same size/shape as Browse */}
              <button
                onClick={() => setFiltersOpen(v => !v)}
                data-builder-filters
                aria-expanded={filtersOpen}
                aria-controls="builder-filters-panel"
                className={`shrink-0 flex items-center gap-1.5 text-[10px] tracking-[0.12em] uppercase font-bold border rounded-full px-3.5 py-1.5 transition-colors duration-200 ${
                  filtersOpen
                    ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]"
                    : "border-[var(--foreground-muted)] text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
                }`}
              >
                <svg width="11" height="9" viewBox="0 0 13 10" fill="none">
                  <path d="M1 1.5H12M3 5H10M5 8.5H8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
                {t.filter}
                {activeFilterCount > 0 && (
                  <span className={`w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center ${
                    filtersOpen
                      ? "bg-[var(--background)] text-[var(--foreground)]"
                      : "bg-[var(--foreground)] text-[var(--background)]"
                  }`}>
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Category chips — scrollable, no scrollbar */}
              <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {/* All chip */}
                <button
                  onClick={() => { setCatalogCategory(null); setLikedOnly(false); }}
                  aria-pressed={catalogCategory === null && !likedOnly}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                    catalogCategory === null && !likedOnly
                      ? "bg-[var(--foreground)] text-[var(--background)]"
                      : "border border-[var(--border-strong)] text-[var(--foreground-muted)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {t.all}
                </button>

                {/* Liked chip — right after All */}
                <button
                  onClick={() => { setLikedOnly(v => !v); if (!likedOnly) setCatalogCategory(null); }}
                  aria-pressed={likedOnly}
                  className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                    likedOnly
                      ? "bg-[var(--foreground)] text-[var(--background)]"
                      : "border border-[var(--border-strong)] text-[var(--foreground-muted)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <svg width="11" height="11" viewBox="0 0 16 16" fill="none">
                    <path d="M8 13.5C8 13.5 2 9.5 2 5.5C2 3.567 3.567 2 5.5 2C6.695 2 7.739 2.6 8.368 3.531C8.997 2.6 10.041 2 11.236 2C13.169 2 14.736 3.567 14.736 5.5C14.736 9.5 8 13.5 8 13.5Z" stroke="currentColor" strokeWidth="1.3" fill={likedOnly ? "currentColor" : "none"} />
                  </svg>
                  {t.liked}
                </button>

                {/* Values are SLOT ids (not bare categories) so filterByCategory
                    expands them via slot.categories — identical to the left-hand
                    slots and the mobile chips. This keeps "Bottoms" showing every
                    leg piece (bottoms/jeans/shorts/skirts/dresses/jumpsuits) and
                    "Shoes" showing only footwear, everywhere. */}
                {([
                  { label: "Tops", value: "top" },
                  { label: "Outerwear", value: "outerwear" },
                  { label: "Bottoms", value: "bottom" },
                  { label: "Shoes", value: "shoes" },
                  { label: "Accessories", value: "accessories" },
                  { label: "Bags", value: "bags" },
                  { label: "New In", value: "new-in" },
                ] as Array<{ label: string; value: string | null }>).map(({ label, value }) => {
                  const isNewIn = value === "new-in";
                  const isActive = isNewIn ? sortBy === "new-in" : catalogCategory === value;
                  return (
                    <button
                      key={label}
                      onClick={() => {
                        if (isNewIn) {
                          setSortBy(sortBy === "new-in" ? "featured" : "new-in");
                        } else {
                          setCatalogCategory(isActive ? null : value);
                          setSelectedSubcategories([]);
                        }
                      }}
                      aria-pressed={isActive}
                      className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                        isActive
                          ? "bg-[var(--foreground)] text-[var(--background)]"
                          : "border border-[var(--border-strong)] text-[var(--foreground-muted)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      {t.chip[value ?? "all"] ?? label}
                    </button>
                  );
                })}

              </div>
              {/* Right controls: sort */}
              <div className="shrink-0 flex items-center gap-2">
                <div className="relative" ref={sortDropRef}>
                  <button
                    onClick={() => setSortDropOpen(v => !v)}
                    aria-expanded={sortDropOpen}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[11px] font-semibold transition-colors duration-150 ${
                      sortDropOpen
                        ? "bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)]"
                        : "border-[var(--border-strong)] text-[var(--foreground-muted)] hover:border-[var(--foreground)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {t.sortShort[sortBy]}
                    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" className={`transition-transform duration-200 ${sortDropOpen ? "rotate-180" : ""}`}>
                      <path d="M1 2.5L4 5.5L7 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {sortDropOpen && (
                    <div className="absolute right-0 top-full mt-1 z-50 min-w-[120px] bg-[var(--background)] border border-[var(--border)] rounded-xl shadow-lg overflow-hidden">
                      {([
                        { value: "featured", label: "Featured" },
                        { value: "price-asc", label: "Price ↑" },
                        { value: "price-desc", label: "Price ↓" },
                      ] as { value: typeof sortBy; label: string }[]).map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => { setSortBy(opt.value); setSortDropOpen(false); }}
                          aria-pressed={sortBy === opt.value}
                          className={`w-full text-left px-4 py-2.5 text-[10px] tracking-[0.12em] uppercase transition-colors duration-150 ${
                            sortBy === opt.value
                              ? "text-[var(--foreground)] bg-[var(--fg-overlay-05)]"
                              : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
                          }`}
                        >
                          {t.sortShort[opt.value] ?? opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Product grid — 4 columns */}
            <div ref={catalogScrollRef} className="flex-1 overflow-y-auto p-3">
              {expandedCatalogItems.length === 0 ? (
                <div className="h-full min-h-[320px] flex flex-col items-center justify-center gap-4 px-8 bg-[var(--surface)]">
                  <div className="w-20 h-20 border border-dashed border-[var(--border-strong)] flex items-center justify-center">
                    <svg width="36" height="36" viewBox="0 0 40 40" fill="none" className="text-[var(--foreground-subtle)] opacity-30">
                      <path d="M20 4C20 4 14 8 8 8V28C8 28 14 28 20 36C26 28 32 28 32 28V8C26 8 20 4 20 4Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                      <path d="M20 4V36" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                      <path d="M14 16H26M14 22H22" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="text-center space-y-1">
                    <p className="font-mono text-[9px] tracking-[0.18em] uppercase text-[var(--foreground-subtle)]">
                      {likedOnly ? t.noSaved : search ? t.noResultsFound : t.endOfCatalog}
                    </p>
                    <p className="text-[11px] text-[var(--foreground-subtle)] opacity-60">
                      {likedOnly ? t.likeFirst : search ? t.tryOther : t.thatsAll}
                    </p>
                  </div>
                </div>
              ) : (<>
                {catalogOldFailed && (
                  <div role="alert" className="flex flex-col items-center gap-3 pt-3 pb-6 text-center">
                    <p className="text-[13px] text-[var(--foreground-muted)]">{t.loadFailed}</p>
                    <button
                      type="button"
                      onClick={retryCatalog}
                      className="h-11 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold active:scale-[0.97] transition-transform"
                    >
                      {t.tryAgain}
                    </button>
                  </div>
                )}
                <m.div
                  className="grid grid-cols-4 gap-3"
                  // No staggerChildren: at 0.05s each, the last of a few hundred
                  // cards began appearing sixteen seconds in, which is the
                  // "cards take forever" feeling. The children stagger
                  // themselves off their index instead, capped, so the ramp is a
                  // third of a second however many there are.
                  variants={{ hidden: {}, show: {} }}
                  initial="hidden"
                  animate="show"
                >
                    {gridItems.map((item, cardIndex) => {
                      const { product, forcedVariant } = item;
                      const matchingSlots = SLOTS.filter(s => s.categories.includes(product.category));
                      const selectedSlot = matchingSlots.find(s => selection[s.id]?.id === product.id);
                      const isSelected = !!selectedSlot;
                      const variantId = selectedSlot ? variantOverrides[selectedSlot.id] : undefined;
                      const targetSlot = selectedSlot ?? matchingSlots[0];
                      const previewVariantId = catalogPreviews[product.id];
                      const activeVariant = product.variants?.find(v => v.id === (previewVariantId ?? variantId));
                      const colorImageKeys = Object.keys(product.colorImages ?? {});
                      const hasColorImages = colorImageKeys.length > 1;
                      const selectedColorKey = catalogColorPreviews[product.id] ?? colorImageKeys[0];
                      const colorImageUrl = hasColorImages && product.colorImages![selectedColorKey]?.[0]
                        ? product.colorImages![selectedColorKey][0]
                        : null;
                      // One answer for the photo, the name and the price. A
                      // colour variant is a separate product row, so switching
                      // swatches has to move all three — the card used to swap
                      // the picture and keep the other row's name and price.
                      // `forcedVariant` is the expanded-catalogue case, where
                      // the card *is* that variant, so it outranks a colourway
                      // previewed within the original row.
                      const shownVariant = forcedVariant ?? activeVariant ?? null;
                      const shown = displayedProduct(product, {
                        variant: shownVariant,
                        colorImages: forcedVariant ? null : (colorImageUrl ? product.colorImages![selectedColorKey] : null),
                      });
                      const displayImage = shown.imageUrl;
                      const backdrop = shown.bgColor;
                      const hasVariants = (product.variants?.length ?? 0) > 1;

                      return (
                        <m.div
                          key={item.key}
                          onMouseEnter={() => setHoveredCard(item.key)}
                          onMouseLeave={() => setHoveredCard(c => (c === item.key ? null : c))}
                          onClick={() => selectProduct(product)}
                          custom={cardIndex}
                          variants={{
                            hidden: { opacity: 0, y: 10 },
                            show: (i: number) => ({
                              opacity: 1,
                              y: 0,
                              transition: { duration: 0.28, ease: 'easeOut' as const, delay: Math.min(i, 12) * 0.025 },
                            }),
                          }}
                          className={`group relative rounded-xl border bg-[var(--background)] overflow-hidden cursor-pointer hover:shadow-md transition-colors duration-200 flex flex-col text-left ${
                            isSelected
                              ? "ring-2 ring-[var(--foreground)] border-[var(--foreground)]"
                              : "border-[var(--border)] hover:border-[var(--foreground-muted)]"
                          }`}
                        >
                          {/* The card's own button for keyboards and screen readers
                              (G2-101): a sibling of the like and colour buttons, not
                              their parent. It lies over the card for the focus ring
                              only — clicks pass through to the card underneath, and
                              Enter/Space reach the card's onClick by bubbling. */}
                          <button
                            type="button"
                            aria-label={isSelected ? t.inLook(product.brand, shown.name) : t.add(product.brand, shown.name)}
                            aria-pressed={isSelected}
                            className="absolute inset-0 z-[1] rounded-xl! pointer-events-none outline-offset-[-3px]!"
                          />
                          {/* Image */}
                          <div className="relative aspect-[3/4] bg-white overflow-hidden" style={photoBackdrop(backdrop)}>
                            <CatalogCardImages
                              images={shown.images}
                              alt={shown.name}
                              isHovered={hoveredCard === item.key}
                              resetKey={`${shownVariant?.id ?? product.id}:${displayImage ?? ""}`}
                            />
                            {/* Top-left: + / ✓ add to outfit */}
                            {!isSelected && (
                              <div className="absolute top-2 left-2 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm border border-[var(--border)] shadow-sm flex items-center justify-center text-[var(--foreground-muted)] opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                                  <line x1="5" y1="1" x2="5" y2="9" />
                                  <line x1="1" y1="5" x2="9" y2="5" />
                                </svg>
                              </div>
                            )}
                            {isSelected && (
                              <div className="absolute top-2 left-2 w-7 h-7 rounded-full bg-[var(--foreground)] flex items-center justify-center">
                                <svg width="10" height="8" viewBox="0 0 12 10" fill="none">
                                  <path d="M1.5 5L4.5 8L10.5 1.5" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </div>
                            )}
                            {/* Top-right: heart like button */}
                            <button
                              onClick={e => { e.stopPropagation(); toggleProductLike(product.id); }}
                              className={`absolute top-2 right-2 w-9 h-9 md:w-7 md:h-7 flex items-center justify-center bg-black/80 md:hover:bg-black backdrop-blur-sm rounded-full transition-[opacity,scale,background-color] duration-200 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 opacity-100 md:hover:scale-110 active:scale-[0.97]`}
                              aria-label={t.like(likedProducts.includes(product.id))}
                            >
                              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className="text-white">
                                <path
                                  d="M8 13.5C8 13.5 2 9.5 2 5.5C2 3.567 3.567 2 5.5 2C6.695 2 7.739 2.6 8.368 3.531C8.997 2.6 10.041 2 11.236 2C13.169 2 14.736 3.567 14.736 5.5C14.736 9.5 8 13.5 8 13.5Z"
                                  stroke="currentColor"
                                  strokeWidth="1.3"
                                  fill={likedProducts.includes(product.id) ? "currentColor" : "none"}
                                />
                              </svg>
                            </button>
                            {/* Colour swatches — slide up on hover */}
                            {hasColorImages && (
                              <div
                                className="absolute bottom-0 left-0 right-0 pointer-events-none group-hover:pointer-events-auto"
                                onClick={e => e.stopPropagation()}
                              >
                                <div className="translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out flex gap-1 p-1.5 pt-5 bg-gradient-to-t from-black/70 via-black/30 to-transparent">
                                  {colorImageKeys.map((color, idx) => {
                                    const previewImg = product.colorImages![color]?.[0];
                                    const isActive = selectedColorKey === color;
                                    return (
                                      <button
                                        key={color}
                                        {...swatchTitle(color, isActive)}
                                        onClick={e => {
                                          e.stopPropagation();
                                          setCatalogColorPreviews(prev => ({ ...prev, [product.id]: color }));
                                          if (isSelected && targetSlot) {
                                            setColorImageOverrides(prev => ({ ...prev, [targetSlot.id]: color }));
                                          }
                                        }}
                                        style={{ transitionDelay: `${idx * 25}ms` }}
                                        className={`relative w-6 h-6 shrink-0 overflow-hidden border rounded-full transition-[color,background-color,border-color,transform] duration-200 ${
                                          isActive
                                            ? "border-white scale-110 shadow-md"
                                            : "border-white/50 hover:border-white hover:scale-105"
                                        }`}
                                      >
                                        {previewImg
                                          ? <Image src={previewImg} alt="" width={24} height={24} className="w-full h-full object-cover" />
                                          : <span className="text-[6px] text-white leading-none capitalize block mt-1 text-center">{color[0]}</span>
                                        }
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                          {/* Info */}
                          <div className="px-3 pt-3 pb-3.5">
                            <p className="text-[13px] font-semibold text-[var(--foreground)] truncate leading-snug" translate="no">{product.brand}</p>
                            <p className="text-[11px] text-[var(--foreground-muted)] truncate mt-0.5 leading-snug" translate="no">{shown.name}</p>
                            <p className="text-[12px] font-medium text-[var(--foreground)] mt-1.5">{priceText(product, shownVariant)}</p>
                            {hasVariants && (() => {
                              const variants = product.variants!;
                              const MAX = 5;
                              const visible = variants.slice(0, MAX);
                              const hidden = variants.length - MAX;
                              const popupKey = `catalog-${product.id}-variant`;
                              return (
                                <div className="relative flex items-center gap-1 mt-1" onClick={e => e.stopPropagation()}>
                                  {visible.map(swatch => {
                                    const activeId = catalogPreviews[product.id] ?? (isSelected ? variantId : null) ?? forcedVariant?.id ?? product.id;
                                    const isSwatchActive = activeId === swatch.id;
                                    return (
                                      <button
                                        key={swatch.id}
                                        {...swatchTitle(swatch.colorName, isSwatchActive)}
                                        onClick={e => {
                                          e.stopPropagation();
                                          setCatalogPreviews(prev => ({ ...prev, [product.id]: swatch.id }));
                                          if (isSelected && targetSlot) selectVariant(targetSlot.id, swatch);
                                        }}
                                        className={`w-3.5 h-3.5 shrink-0 rounded-full transition-transform duration-150 ${isSwatchActive ? "scale-110" : "hover:scale-105"}`}
                                        style={{
                                          background: swatch.colorHex === "#multicolor"
                                            ? "conic-gradient(red, orange, yellow, green, blue, violet, red)"
                                            : swatch.colorHex,
                                          boxShadow: isSwatchActive
                                            ? "0 0 0 2px #fff, 0 0 0 4px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(0,0,0,0.08)"
                                            : "0 0 0 1.5px #fff, 0 0 0 3px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.08)",
                                        }}
                                      />
                                    );
                                  })}
                                  {hidden > 0 && (
                                    <button
                                      onClick={e => { e.stopPropagation(); setOpenSwatchPopup(openSwatchPopup === popupKey ? null : popupKey); }}
                                      aria-label={t.moreColors(hidden)}
                                      aria-expanded={openSwatchPopup === popupKey}
                                      className="w-3.5 h-3.5 shrink-0 rounded-full flex items-center justify-center bg-[var(--foreground)] text-[var(--background)] hover:opacity-70 transition-opacity"
                                      style={{ boxShadow: "0 0 0 1.5px #fff, 0 0 0 3px rgba(0,0,0,0.22)" }}
                                    >
                                      <svg width="7" height="7" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                        <line x1="4" y1="1" x2="4" y2="7" />
                                        <line x1="1" y1="4" x2="7" y2="4" />
                                      </svg>
                                    </button>
                                  )}
                                  {openSwatchPopup === popupKey && (
                                    <div
                                      onClick={e => e.stopPropagation()}
                                      className="absolute bottom-full left-0 mb-1 bg-[var(--background)] border border-[var(--border)] p-2 shadow-lg z-50 flex flex-wrap gap-1.5"
                                      style={{ minWidth: "80px", maxWidth: "140px" }}
                                    >
                                      {variants.map(swatch => {
                                        const activeId = catalogPreviews[product.id] ?? (isSelected ? variantId : null) ?? forcedVariant?.id ?? product.id;
                                        const isSwatchActive = activeId === swatch.id;
                                        return (
                                          <button
                                            key={swatch.id}
                                            {...swatchTitle(swatch.colorName, isSwatchActive)}
                                            onClick={e => {
                                              e.stopPropagation();
                                              setCatalogPreviews(prev => ({ ...prev, [product.id]: swatch.id }));
                                              if (isSelected && targetSlot) selectVariant(targetSlot.id, swatch);
                                              setOpenSwatchPopup(null);
                                            }}
                                            className={`w-3.5 h-3.5 shrink-0 rounded-full transition-transform duration-150 ${isSwatchActive ? "scale-110" : "hover:scale-105"}`}
                                            style={{
                                              background: swatch.colorHex === "#multicolor"
                                                ? "conic-gradient(red, orange, yellow, green, blue, violet, red)"
                                                : swatch.colorHex,
                                              boxShadow: isSwatchActive
                                                ? "0 0 0 2px #fff, 0 0 0 4px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(0,0,0,0.08)"
                                                : "0 0 0 1.5px #fff, 0 0 0 3px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.08)",
                                            }}
                                          />
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </m.div>
                      );
                    })}
                </m.div>
              </>)}
              {/* The next batch is drawn as this comes within a screen of view. */}
              {gridCount < catalogTotal && <div ref={gridEndRef} aria-hidden="true" className="h-px" />}
              {catalogMoreFailed && (
                <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
                  <p className="text-[13px] text-[var(--foreground-muted)]">{t.moreFailed}</p>
                  <button
                    type="button"
                    onClick={retryCatalog}
                    className="h-11 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold active:scale-[0.97] transition-transform"
                  >
                    {t.tryAgain}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT PANEL: In this look (300px) ────────────────────────── */}
          <aside className="flex flex-col border-l border-[var(--border)] bg-[var(--background)] min-h-0 overflow-hidden shrink-0" style={{ width: 300 }}>

            {/* Header row 1 — aligned with center-panel search bar (h-[60px]) */}
            <div className="px-6 h-[60px] shrink-0 flex items-center">
              <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--foreground-subtle)]">{t.inThisLook}</p>
            </div>
            {/* Header row 2 — aligned with center-panel category chips (h-[50px]) */}
            <div className="px-6 h-[50px] shrink-0 border-b border-[var(--border)] flex items-center">
              <p className="text-2xl font-bold text-[var(--foreground)]">
                {t.pieces(selectedCount)}
              </p>
            </div>

            {/* Slot cards */}
            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
              {SLOTS.map(slot => {
                const picked = selection[slot.id];
                const variantId = variantOverrides[slot.id];
                const activeVariant = picked?.variants?.find(v => v.id === variantId);
                const colorKey = colorImageOverrides[slot.id];
                // Name, price and photo together: the swatch picks a different
                // product row, so the card must stop showing the old row's name.
                const shown = picked
                  ? displayedProduct(picked, {
                      variant: activeVariant,
                      colorImages: colorKey ? picked.colorImages?.[colorKey] : null,
                    })
                  : null;
                const displayImage = shown?.imageUrl;

                if (!picked) {
                  return (
                    <button
                      key={slot.id}
                      onClick={() => setCatalogCategory(slot.id)}
                      data-empty-slot={slot.id}
                      className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/50 p-3 flex items-center gap-3 cursor-pointer hover:border-[var(--foreground-muted)] transition-colors text-left w-full"
                    >
                      <div className="w-16 h-20 rounded-lg bg-[var(--surface)] flex items-center justify-center shrink-0 text-[var(--foreground-subtle)] opacity-40">
                        <SlotIcon id={slot.id} size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] tracking-[0.14em] uppercase font-medium text-[var(--foreground-subtle)] mb-1">{t.slot[slot.id]}</p>
                        <p className="text-[11px] text-[var(--foreground-subtle)] italic">{t.clickToAdd}</p>
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={slot.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--background)] shadow-sm p-3 flex items-start gap-3 relative cursor-pointer hover:border-[var(--foreground-muted)] transition-colors"
                    onClick={() => setCatalogCategory(slot.id)}
                  >
                    {/* Thumbnail */}
                    <div
                      className="relative w-16 h-20 rounded-lg overflow-hidden bg-white border border-[var(--border)] shrink-0 flex items-center justify-center"
                      style={photoBackdrop(shown?.bgColor)}
                    >
                      {displayImage ? (
                        <ProductImage key={displayImage} src={displayImage} alt={picked!.name} fill sizes="64px" className="swatch-img-enter object-contain" />
                      ) : (
                        <div className="text-[var(--foreground-subtle)] opacity-30"><SlotIcon id={slot.id} size={16} /></div>
                      )}
                    </div>
                    {/* Remove button top-right */}
                    <button
                      onClick={e => clearSlot(slot.id, e)}
                      data-remove-slot={slot.id}
                      className="absolute top-2 right-2 w-7 h-7 md:w-5 md:h-5 rounded-full bg-[var(--surface)] flex items-center justify-center text-[var(--foreground-muted)] hover:bg-[var(--foreground)] hover:text-[var(--background)] transition-colors"
                      aria-label={t.remove(t.slot[slot.id])}
                    >
                      <svg width="8" height="8" viewBox="0 0 10 10" fill="none">
                        <path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                    </button>
                    {/* Info */}
                    <div className="min-w-0 flex-1 pr-4">
                      <p className="text-[9px] tracking-[0.14em] uppercase font-medium text-[var(--foreground-subtle)] mb-1">{t.slot[slot.id]}</p>
                      {picked ? (
                        <>
                          <p className="text-[12px] font-semibold text-[var(--foreground)] leading-snug line-clamp-2" translate="no">{shown!.name}</p>
                          <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5" translate="no">{picked.brand}</p>
                          <p className="text-[13px] font-bold text-[var(--foreground)] mt-1">{priceText(picked, activeVariant)}</p>
                          {/* Variant colour swatches (separate products) */}
                          {(picked.variants?.length ?? 0) > 1 && (() => {
                            const variants = picked.variants!;
                            const MAX = 6;
                            const visible = variants.slice(0, MAX);
                            const hidden = variants.length - MAX;
                            const popupKey = `slot-${slot.id}-variant`;
                            return (
                              <div className="relative flex items-center gap-1 mt-1.5" onClick={e => e.stopPropagation()}>
                                {visible.map(sw => (
                                  <button key={sw.id} {...swatchTitle(sw.colorName, (variantId ?? picked.id) === sw.id)}
                                    onClick={e => { e.stopPropagation(); selectVariant(slot.id, sw); }}
                                    className={`w-4 h-4 shrink-0 rounded-full transition-[transform,opacity] duration-200 ${(variantId ?? picked.id) === sw.id ? "scale-125" : "hover:scale-110 opacity-70 hover:opacity-100"}`}
                                    style={{
                                      background: sw.colorHex === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : sw.colorHex,
                                      boxShadow: (variantId ?? picked.id) === sw.id
                                        ? "inset 0 0 0 1px rgba(0,0,0,0.22), 0 0 0 2px var(--background), 0 0 0 3.5px var(--foreground)"
                                        : "inset 0 0 0 1px rgba(0,0,0,0.22), 0 0 0 0.5px rgba(128,128,128,0.35)",
                                    }}
                                  />
                                ))}
                                {hidden > 0 && (
                                  <button
                                    onClick={e => { e.stopPropagation(); setOpenSwatchPopup(openSwatchPopup === popupKey ? null : popupKey); }}
                                    aria-label={t.moreColors(hidden)}
                                    aria-expanded={openSwatchPopup === popupKey}
                                    className="w-3.5 h-3.5 shrink-0 rounded-full flex items-center justify-center bg-[var(--foreground)] text-[var(--background)] hover:opacity-70 transition-opacity"
                                    style={{ boxShadow: "0 0 0 1.5px #fff, 0 0 0 3px rgba(0,0,0,0.22)" }}
                                  >
                                    <svg width="7" height="7" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                      <line x1="4" y1="1" x2="4" y2="7" />
                                      <line x1="1" y1="4" x2="7" y2="4" />
                                    </svg>
                                  </button>
                                )}
                                {openSwatchPopup === popupKey && (
                                  <div
                                    onClick={e => e.stopPropagation()}
                                    className="absolute top-full left-0 mt-1 bg-[var(--background)] border border-[var(--border)] p-2 shadow-lg z-50 flex flex-wrap gap-1.5"
                                    style={{ minWidth: "80px", maxWidth: "160px" }}
                                  >
                                    {variants.map(sw => (
                                      <button key={sw.id} {...swatchTitle(sw.colorName, (variantId ?? picked.id) === sw.id)}
                                        onClick={e => { e.stopPropagation(); selectVariant(slot.id, sw); setOpenSwatchPopup(null); }}
                                        className={`w-4 h-4 shrink-0 rounded-full transition-[transform,opacity] duration-200 ${(variantId ?? picked.id) === sw.id ? "scale-125" : "hover:scale-110 opacity-70 hover:opacity-100"}`}
                                        style={{
                                          background: sw.colorHex === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : sw.colorHex,
                                          boxShadow: (variantId ?? picked.id) === sw.id
                                            ? "inset 0 0 0 1px rgba(0,0,0,0.22), 0 0 0 2px var(--background), 0 0 0 3.5px var(--foreground)"
                                            : "inset 0 0 0 1px rgba(0,0,0,0.22), 0 0 0 0.5px rgba(128,128,128,0.35)",
                                        }}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          {/* colorImages swatches (multiple colours within same product) */}
                          {Object.keys(picked.colorImages ?? {}).length > 1 && (() => {
                            const colorKeys = Object.keys(picked.colorImages!);
                            const MAX = 6;
                            const visibleKeys = colorKeys.slice(0, MAX);
                            const hidden = colorKeys.length - MAX;
                            const popupKey = `slot-${slot.id}-colorImage`;
                            return (
                              <div className="relative flex items-center gap-1 mt-1.5" onClick={e => e.stopPropagation()}>
                                {visibleKeys.map(color => {
                                  const img = picked.colorImages![color]?.[0];
                                  const isActive = (colorImageOverrides[slot.id] ?? colorKeys[0]) === color;
                                  return (
                                    <button key={color} {...swatchTitle(color, isActive)}
                                      onClick={e => { e.stopPropagation(); setColorImageOverrides(prev => ({ ...prev, [slot.id]: color })); }}
                                      className={`relative w-4 h-4 rounded-full overflow-hidden shrink-0 transition-[color,background-color,border-color,opacity,transform] duration-150 ${isActive ? "ring-2 ring-offset-1 ring-[var(--foreground)] scale-110" : "opacity-60 hover:opacity-100 hover:scale-105"}`}
                                    >
                                      {img && <Image src={img} alt="" width={16} height={16} className="w-full h-full object-cover" />}
                                    </button>
                                  );
                                })}
                                {hidden > 0 && (
                                  <button
                                    onClick={e => { e.stopPropagation(); setOpenSwatchPopup(openSwatchPopup === popupKey ? null : popupKey); }}
                                    aria-label={t.moreColors(hidden)}
                                    aria-expanded={openSwatchPopup === popupKey}
                                    className="w-3.5 h-3.5 shrink-0 rounded-full flex items-center justify-center bg-[var(--foreground)] text-[var(--background)] hover:opacity-70 transition-opacity"
                                    style={{ boxShadow: "0 0 0 1.5px #fff, 0 0 0 3px rgba(0,0,0,0.22)" }}
                                  >
                                    <svg width="7" height="7" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                      <line x1="4" y1="1" x2="4" y2="7" />
                                      <line x1="1" y1="4" x2="7" y2="4" />
                                    </svg>
                                  </button>
                                )}
                                {openSwatchPopup === popupKey && (
                                  <div
                                    onClick={e => e.stopPropagation()}
                                    className="absolute top-full left-0 mt-1 bg-[var(--background)] border border-[var(--border)] p-2 shadow-lg z-50 flex flex-wrap gap-1.5"
                                    style={{ minWidth: "80px", maxWidth: "160px" }}
                                  >
                                    {colorKeys.map(color => {
                                      const img = picked.colorImages![color]?.[0];
                                      const isActive = (colorImageOverrides[slot.id] ?? colorKeys[0]) === color;
                                      return (
                                        <button key={color} {...swatchTitle(color, isActive)}
                                          onClick={e => { e.stopPropagation(); setColorImageOverrides(prev => ({ ...prev, [slot.id]: color })); setOpenSwatchPopup(null); }}
                                          className={`relative w-4 h-4 rounded-full overflow-hidden shrink-0 transition-[color,background-color,border-color,opacity,transform] duration-150 ${isActive ? "ring-2 ring-offset-1 ring-[var(--foreground)] scale-110" : "opacity-60 hover:opacity-100 hover:scale-105"}`}
                                        >
                                          {img && <Image src={img} alt="" width={16} height={16} className="w-full h-full object-cover" />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </>
                      ) : (
                        <p className="text-[11px] text-[var(--foreground-subtle)] italic">{t.clickToAdd}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer: Total + Share Look + Clear Look */}
            <div className="shrink-0 border-t border-[var(--border)] px-6 py-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)]">{t.total}</p>
                <p className={`text-2xl font-bold transition-colors ${selectedCount > 0 ? "text-[var(--foreground)]" : "text-[var(--foreground-subtle)]"}`}>
                  {selectedCount > 0 ? totalText : "—"}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={shareOutfit}
                  className="flex-1 flex items-center justify-center gap-1.5 border border-[var(--border-strong)] rounded-lg py-2.5 text-[10px] tracking-[0.1em] uppercase font-bold text-[var(--foreground-muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] transition-colors"
                >
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                    <circle cx="12" cy="4" r="2" stroke="currentColor" strokeWidth="1.3" />
                    <circle cx="12" cy="12" r="2" stroke="currentColor" strokeWidth="1.3" />
                    <circle cx="4" cy="8" r="2" stroke="currentColor" strokeWidth="1.3" />
                    <line x1="10.3" y1="5" x2="5.7" y2="7" stroke="currentColor" strokeWidth="1.3" />
                    <line x1="5.7" y1="9" x2="10.3" y2="11" stroke="currentColor" strokeWidth="1.3" />
                  </svg>
                  {copied ? t.copied : t.shareLook}
                </button>
                <button
                  onClick={clearAll}
                  disabled={selectedCount === 0}
                  className="flex-1 flex items-center justify-center gap-1.5 border border-[var(--border-strong)] rounded-lg py-2.5 text-[10px] tracking-[0.1em] uppercase font-bold text-[var(--foreground-muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                    <path d="M3 6H13L12 14H4L3 6Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                    <path d="M1 3H15M6 3V2H10V3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                  {t.clearLook}
                </button>
              </div>
            </div>
          </aside>

          </div>{/* end 3 panels row */}

          {/* ── DESKTOP BOTTOM ACTION BAR ───────────────────────────────────── */}
          <div className="shrink-0 border-t border-[var(--border)] bg-[var(--background)] flex items-center justify-end">
            {/* Actions — sit in the column under the look panel */}
            <div className="shrink-0 flex items-center gap-2 px-4 py-3 border-l border-[var(--border)]" style={{ width: 300 }}>
              {/* Shop the Look — secondary */}
              <button
                onClick={shopTheLook}
                disabled={selectedCount === 0}
                className="flex-1 min-w-0 flex items-center justify-center gap-1.5 border border-[var(--border-strong)] text-[var(--foreground-muted)] px-3 py-2.5 rounded-xl text-[11px] font-semibold whitespace-nowrap hover:border-[var(--foreground)] hover:text-[var(--foreground)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {shopAdded ? (
                  <span>{t.added}</span>
                ) : (
                  <>
                    <span>{selectedCount > 0 ? `${t.shop} ${totalText}` : t.shopTheLook}</span>
                    {selectedCount > 0 && <span>→</span>}
                  </>
                )}
              </button>
              {/* Save — primary */}
              <button
                onClick={saveOutfit}
                disabled={selectedCount === 0}
                className={`flex-1 min-w-0 px-3 py-2.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-[color,background-color,border-color,opacity] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 ${
                  saved
                    ? "bg-[var(--foreground)]/70 text-[var(--background)]"
                    : "bg-[var(--foreground)] text-[var(--background)] hover:opacity-90"
                }`}
              >
                {saved ? (
                  <>
                    <svg width="11" height="9" viewBox="0 0 12 10" fill="none">
                      <path d="M1.5 5L4.5 8L10.5 1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {t.saved}
                  </>
                ) : t.save}
              </button>
              {saved && (
                <Link
                  href="/saved?tab=looks"
                  className="shrink-0 text-[11px] font-semibold text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
                >
                  {t.view}
                </Link>
              )}
            </div>
          </div>

        </div>{/* end hidden md:flex md:flex-col md:h-full */}

        {/* ── MOBILE LAYOUT ─────────────────────────────────────────────────
            Hero canvas + bottom-sheet catalog panel.
        ───────────────────────────────────────────────────────────────────── */}
        {/* On a short screen (iPhone SE with Safari's bars) the canvas, catalog
            and Shop don't all fit: the column scrolls rather than the catalog
            sliding over the look (G2-89). */}
        <div className="md:hidden h-full flex flex-col overflow-y-auto overscroll-contain no-scrollbar">

          {/* Mobile top header: back, the look's name, AI and Save (docs/wiki/design-system.md
              §12.9, mockup v2 «Б · Конструктор»). Save stays soft until a piece is in. */}
          <div className="shrink-0 flex items-center gap-2 px-3 pt-2">
            <Link
              href="/"
              aria-label={t.back}
              className="w-11 h-11 shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--foreground)]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </Link>
            <h1 className="flex-1 min-w-0 ml-1 truncate text-[17px] font-semibold text-[var(--foreground)]">
              {persistedLookId && pendingLookName.trim() ? pendingLookName.trim() : t.newLook}
            </h1>
            <button
              onClick={toggleStylist}
              aria-label={t.openStylist}
              aria-pressed={stylistOpen}
              className={`shrink-0 h-11 px-4 rounded-full border text-[14px] font-semibold transition-colors duration-200 ${
                stylistOpen
                  ? "bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)]"
                  : "bg-[var(--surface)] text-[var(--foreground)] border-[var(--border)]"
              }`}
            >
              AI
            </button>
            <button
              onClick={handleMobileSave}
              disabled={selectedCount === 0}
              className="shrink-0 h-11 px-[18px] rounded-full bg-[var(--foreground)] text-[var(--background)] text-[14px] font-semibold transition-colors duration-200 disabled:bg-[var(--fg-overlay-08)] disabled:text-[var(--foreground-muted)] disabled:cursor-not-allowed"
            >
              {saved ? t.saved : t.save}
            </button>
          </div>

          {/* Mobile collage preview — grows to fill the space the catalog row
              doesn't need, so the look-assembly canvas is the focus of the
              screen instead of the empty area that used to sit under the items. */}
          <div className="flex-1 min-h-[222px] flex flex-col bg-[var(--background)]">

            {/* Collage canvas — flexes to take the available height (floored at
                210px so it never collapses on short viewports). */}
            <div className="relative flex-1 min-h-0 mx-3 mt-3 rounded-3xl overflow-hidden" style={{ minHeight: 210 }}>
              {selectedCount === 0 ? (
                <div data-empty-look tabIndex={-1} className="absolute inset-0 rounded-3xl bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--border)] flex flex-col items-center justify-center text-center px-10 outline-none!">
                  <span className="w-14 h-14 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-center text-[var(--foreground-muted)]">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7 4L3 8v2.5L5.5 9V20h13V9l2.5 1.5V8l-4-4S15.5 6 12 6 7 4 7 4Z" />
                    </svg>
                  </span>
                  <p className="mt-3.5 text-[16px] font-semibold text-[var(--foreground)]">{t.emptyTitle}</p>
                  <p className="mt-1 text-[14px] leading-snug text-[var(--foreground-muted)]">{t.emptyText}</p>
                </div>
              ) : (() => {
                const items = SLOTS
                  .filter(slot => selection[slot.id])
                  .map(slot => {
                    const picked = selection[slot.id]!;
                    const variantId = variantOverrides[slot.id];
                    const activeVariant = picked.variants?.find(v => v.id === variantId);
                    const colorKey = colorImageOverrides[slot.id];
                    const shown = displayedProduct(picked, {
                      variant: activeVariant,
                      colorImages: colorKey ? picked.colorImages?.[colorKey] : null,
                    });
                    return { slotId: slot.id, name: shown.name, imageUrl: shown.imageUrl };
                  });

                const n = items.length;

                // One light field (docs/wiki/design-system.md §12.5): white seams, and the
                // remove control is a light circle in a 44px target (§12.6).
                const removeButton = (item: { slotId: string; name: string }) => (
                  <button
                    onClick={() => clearSlot(item.slotId as SlotId)}
                    data-remove-slot={item.slotId}
                    className="absolute top-0 right-0 w-11 h-11 flex items-center justify-center z-10"
                    aria-label={t.remove(item.name)}
                  >
                    <span className="w-7 h-7 rounded-full bg-white/85 flex items-center justify-center text-black">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </span>
                  </button>
                );
                // Photos sized for the cell: the whole width alone, half of it
                // beside another (the preview is a phone layout).
                const cell = (item: { slotId: string; name: string; imageUrl?: string }, key: string, pad = "p-2") => (
                  <div key={key} className="relative overflow-hidden flex-1 bg-white">
                    {item.imageUrl && (
                      <ProductImage src={item.imageUrl} alt={item.name} fill sizes={n === 1 ? "100vw" : "50vw"} className={`object-contain ${pad}`} />
                    )}
                    {removeButton(item)}
                  </div>
                );

                if (n === 1) return (
                  <div className="absolute inset-0 flex">{cell(items[0], "s0", "p-3")}</div>
                );

                if (n === 2) return (
                  <div className="absolute inset-0 flex gap-px bg-white">
                    {items.map((s, i) => cell(s, `s${i}`))}
                  </div>
                );

                if (n === 3) return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white">
                    <div className="flex gap-px bg-white" style={{ flex: "0 0 60%" }}>
                      {items.slice(0, 2).map((s, i) => cell(s, `s${i}`))}
                    </div>
                    <div className="relative overflow-hidden flex-1 bg-white">
                      {items[2].imageUrl && (
                        <ProductImage src={items[2].imageUrl} alt={items[2].name} fill sizes="100vw" className="object-contain p-2" />
                      )}
                      {removeButton(items[2])}
                    </div>
                  </div>
                );

                if (n === 4) return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white">
                    <div className="flex gap-px flex-1 bg-white">
                      {items.slice(0, 2).map((s, i) => cell(s, `s${i}`))}
                    </div>
                    <div className="flex gap-px flex-1 bg-white">
                      {items.slice(2, 4).map((s, i) => cell(s, `s${i + 2}`))}
                    </div>
                  </div>
                );

                if (n === 5) return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white">
                    <div className="flex gap-px bg-white" style={{ flex: "0 0 57%" }}>
                      {items.slice(0, 2).map((s, i) => cell(s, `s${i}`))}
                    </div>
                    <div className="flex gap-px bg-white" style={{ flex: "0 0 43%" }}>
                      {items.slice(2, 5).map((s, i) => cell(s, `s${i + 2}`))}
                    </div>
                  </div>
                );

                return (
                  <div className="absolute inset-0 flex flex-col gap-px bg-white">
                    <div className="flex gap-px bg-white" style={{ flex: "0 0 40%" }}>
                      {items.slice(0, 2).map((s, i) => cell(s, `s${i}`))}
                    </div>
                    <div className="flex gap-px bg-white" style={{ flex: "0 0 33%" }}>
                      {items.slice(2, 5).map((s, i) => cell(s, `s${i + 2}`))}
                    </div>
                    <div className="relative overflow-hidden bg-white" style={{ flex: "0 0 27%" }}>
                      {items[5].imageUrl && (
                        <ProductImage src={items[5].imageUrl} alt={items[5].name} fill sizes="100vw" className="object-contain p-2" />
                      )}
                      {removeButton(items[5])}
                    </div>
                  </div>
                );
              })()}

              {/* The total and "clear" sit on the canvas as light pills (§12.6). */}
              {selectedCount > 0 && (
                <>
                  <span className="absolute left-3 bottom-3 z-10 h-8 px-3 rounded-full bg-white/85 text-black flex items-center gap-1 text-[13px]">
                    <b className="font-semibold">{totalText}</b> · {t.pieces(selectedCount)}
                  </span>
                  <button
                    onClick={clearAll}
                    aria-label={t.clearAll}
                    className="absolute right-1 bottom-1 z-10 w-12 h-12 flex items-center justify-center"
                  >
                    <span className="w-8 h-8 rounded-full bg-white/85 flex items-center justify-center text-black">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
                      </svg>
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Bottom panel — filters + products. Sized to its content (not
              flex-1) so the catalog row is only as tall as the cards need,
              handing the leftover height to the collage canvas above. A little
              bottom padding lifts the items off the bottom of the interface so
              the layout breathes without bringing back the old empty gap. */}
          <div className="shrink-0 flex flex-col bg-[var(--background)] pb-3">

            {/* Filters + category chips in one scrollable row */}
            {/* 40px pills (§12.10); each one's `after:` reaches 2px into the row's
                `py-0.5`, so the hit area is 44px without the scroll row clipping it. */}
            <div className="shrink-0 flex items-center gap-1.5 px-3 pt-3 pb-0.5 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setMobileFiltersOpen(true)}
                data-builder-filters
                aria-label={t.filtersOn(activeFilterCount)}
                className={`relative shrink-0 w-10 h-10 rounded-full border flex items-center justify-center transition-colors max-md:after:absolute max-md:after:-inset-[3px] ${
                  hasActiveFilters
                    ? "bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)]"
                    : "bg-[var(--surface)] text-[var(--foreground)] border-[var(--border)]"
                }`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M7 12h10M10 17h4" />
                </svg>
              </button>
              {MOBILE_CHIPS.map(({ label, value }) => {
                const isActive = catalogCategory === value && !likedOnly;
                return (
                  <button
                    key={label}
                    onClick={() => { setCatalogCategory(catalogCategory === value ? null : value); setLikedOnly(false); }}
                    aria-pressed={isActive}
                    className={`max-md:relative shrink-0 h-10 px-[15px] rounded-full text-[13px] whitespace-nowrap transition-colors max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-0.5 ${
                      isActive
                        ? "bg-[var(--foreground)] text-[var(--background)] font-semibold"
                        : "bg-[var(--fg-overlay-08)] text-[var(--foreground)]"
                    }`}
                  >
                    {t.chip[value ?? "all"] ?? label}
                  </button>
                );
              })}
              <button
                onClick={() => { setLikedOnly(v => !v); setCatalogCategory(null); }}
                aria-pressed={likedOnly}
                className={`max-md:relative shrink-0 flex items-center gap-1.5 h-10 px-[15px] rounded-full text-[13px] whitespace-nowrap transition-colors max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-0.5 ${
                  likedOnly
                    ? "bg-[var(--foreground)] text-[var(--background)] font-semibold"
                    : "bg-[var(--fg-overlay-08)] text-[var(--foreground)]"
                }`}
              >
                <svg width="11" height="11" viewBox="0 0 16 16" fill={likedOnly ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 13.5C8 13.5 1.5 9.5 1.5 5.5C1.5 3.57 3.07 2 5 2C6.19 2 7.24 2.61 8 3.5C8.76 2.61 9.81 2 11 2C12.93 2 14.5 3.57 14.5 5.5C14.5 9.5 8 13.5 8 13.5Z" />
                </svg>
                {t.liked}
              </button>
            </div>

            {/* Horizontal product scroll — fixed height that fits a card
                (image + brand/name/price), keeping the catalog compact. */}
            <div ref={mobileScrollRef} className="shrink-0 overflow-x-auto overflow-y-hidden no-scrollbar" style={{ minHeight: 204 }}>
              {expandedCatalogItems.length === 0 && catalogStatus === "loading" ? (
                // The card plaque with soft blocks, as Browse's phone skeleton.
                <div role="status" aria-label={t.loading} className="flex gap-2 px-3 pt-3 pb-1 items-start">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="shrink-0 w-[124px] rounded-[14px] overflow-hidden bg-[var(--surface)] animate-pulse">
                      <div className="h-[140px] bg-[var(--fg-overlay-08)]" />
                      <div className="px-2.5 pt-[11px] pb-3">
                        <div className="h-[11px] w-3/5 rounded-md bg-[var(--fg-overlay-08)]" />
                        <div className="mt-1.5 h-[11px] w-2/5 rounded-md bg-[var(--fg-overlay-08)]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : expandedCatalogItems.length === 0 && catalogStatus === "failed" ? (
                <div role="alert" className="h-[204px] flex flex-col items-center justify-center gap-3 px-6 text-center">
                  <p className="text-[13px] text-[var(--foreground-muted)]">{t.loadFailed}</p>
                  <button
                    type="button"
                    onClick={retryCatalog}
                    className="h-11 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold active:scale-[0.97] transition-transform"
                  >
                    {t.tryAgain}
                  </button>
                </div>
              ) : expandedCatalogItems.length === 0 ? (
                <div className="h-[204px] flex items-center justify-center">
                  <p className="text-[13px] text-[var(--foreground-muted)]">
                    {search ? t.noResults : t.noPieces}
                  </p>
                </div>
              ) : (
                <div className="flex gap-2 px-3 pt-3 pb-1 items-start">
                  {catalogOldFailed && (
                    <div role="alert" className="shrink-0 w-[140px] flex flex-col items-center justify-center gap-3 px-2 text-center">
                      <p className="text-[13px] text-[var(--foreground-muted)]">{t.loadFailed}</p>
                      <button
                        type="button"
                        onClick={retryCatalog}
                        className="h-11 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold active:scale-[0.97] transition-transform"
                      >
                        {t.tryAgain}
                      </button>
                    </div>
                  )}
                  {rowItems.map((item, cardIndex) => {
                    const { product, forcedVariant } = item;
                    const matchingSlots = SLOTS.filter(s => s.categories.includes(product.category));
                    const selectedSlot = matchingSlots.find(s => selection[s.id]?.id === product.id);
                    const isSelected = !!selectedSlot;
                    const variantId = selectedSlot ? variantOverrides[selectedSlot.id] : undefined;
                    const previewVariantId = catalogPreviews[product.id];
                    const activeVariant = product.variants?.find(v => v.id === (previewVariantId ?? variantId));
                    const colorImageKeys = Object.keys(product.colorImages ?? {});
                    const hasColorImages = colorImageKeys.length > 1;
                    const selectedColorKey = catalogColorPreviews[product.id] ?? colorImageKeys[0];
                    const colorImageUrl = hasColorImages && product.colorImages![selectedColorKey]?.[0]
                      ? product.colorImages![selectedColorKey][0]
                      : null;
                    const shownVariant = forcedVariant ?? activeVariant ?? null;
                    const shown = displayedProduct(product, {
                      variant: shownVariant,
                      colorImages: forcedVariant ? null : (colorImageUrl ? product.colorImages![selectedColorKey] : null),
                    });
                    const displayImage = shown.imageUrl;

                    return (
                      <div key={item.key} className="shrink-0 w-[124px] flex flex-col rounded-[14px] overflow-hidden bg-[var(--surface)]">
                        {/* Image area — the badge says what a tap does: "+" adds, "✓" is in the look */}
                        <button
                          type="button"
                          aria-label={isSelected ? t.inLook(product.brand, shown.name) : t.add(product.brand, shown.name)}
                          aria-pressed={isSelected}
                          onClick={() => {
                            const hasMultipleColors =
                              Object.keys(product.colorImages ?? {}).length > 1 ||
                              (product.variants?.length ?? 0) > 1;
                            if (isSelected && selectedSlot && hasMultipleColors) {
                              setColorPickerProduct(product);
                              setColorPickerSlot(selectedSlot.id);
                            } else {
                              selectProduct(product);
                            }
                          }}
                          className="relative block w-full overflow-hidden bg-white cursor-pointer h-[140px] outline-offset-[-3px]!"
                        >
                          {/* Sized for the 124 px card. The row asked for every
                              original — about 120 KB each, 48 at once, ~6 MB
                              before the first three showed on a phone. Our own
                              photos now come resized (a tenth of that) and
                              only as they near the screen. */}
                          {displayImage && (
                            <ProductImage
                              src={displayImage}
                              alt={shown.name}
                              fill
                              sizes="124px"
                              loading={cardIndex < ROW_EAGER_PHOTOS ? "eager" : "lazy"}
                              // The three a 390 px screen shows: the page's largest
                              // picture, so ahead of the rest in the queue.
                              fetchPriority={cardIndex < 3 ? "high" : undefined}
                              className="object-contain"
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className={`absolute right-2 bottom-2 w-[26px] h-[26px] rounded-full flex items-center justify-center pointer-events-none ${
                              isSelected ? "bg-[var(--foreground)] text-[var(--background)]" : "bg-white/90 text-black"
                            }`}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d={isSelected ? "M5 12l5 5 9-10" : "M12 6v12M6 12h12"} />
                            </svg>
                          </span>
                          {isSelected && ((product.variants?.length ?? 0) > 1 || Object.keys(product.colorImages ?? {}).length > 1) && (
                            <span className="absolute bottom-1.5 left-1.5 flex items-center gap-0.5 pointer-events-none">
                              {(product.variants?.length ?? 0) > 1
                                ? product.variants!.slice(0, 3).map(sw => sw.imageUrl ? (
                                    <Image key={sw.id} src={sw.imageUrl} alt={sw.colorName} width={14} height={14} className="w-3.5 h-3.5 rounded-sm object-cover border border-white/60 bg-white" />
                                  ) : (
                                    <span key={sw.id} className="w-3.5 h-3.5 rounded-sm border border-white/60" style={{ background: sw.colorHex }} />
                                  ))
                                : Object.keys(product.colorImages!).slice(0, 3).map(c => {
                                    const img = product.colorImages![c]?.[0];
                                    return img ? (
                                      <Image key={c} src={img} alt={c} width={14} height={14} className="w-3.5 h-3.5 rounded-sm object-cover border border-white/60" />
                                    ) : null;
                                  })
                              }
                            </span>
                          )}
                        </button>
                        {/* Info */}
                        <div className="px-2.5 pt-2 pb-2.5">
                          <p className="text-[12px] font-semibold text-[var(--foreground)] truncate leading-snug" translate="no">{product.brand}</p>
                          <p className="text-[12px] text-[var(--foreground-muted)] leading-snug">{priceText(product, shownVariant)}</p>
                        </div>
                      </div>
                    );
                  })}
                  {rowCount < catalogTotal && <div ref={rowEndRef} aria-hidden="true" className="w-px shrink-0 self-stretch" />}
                  {catalogMoreFailed && (
                    <div role="alert" className="shrink-0 w-[140px] flex flex-col items-center justify-center gap-3 px-2 text-center">
                      <p className="text-[13px] text-[var(--foreground-muted)]">{t.moreFailedShort}</p>
                      <button
                        type="button"
                        onClick={retryCatalog}
                        className="h-11 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold active:scale-[0.97] transition-transform"
                      >
                        {t.tryAgain}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Shop the look — the desktop's "Shop $…" (G2-89). Under the
                catalog, above the tab bar: it covers no slot. Only with pieces
                in the look; once they are in the bag it leads there, as the
                builder on a phone has no bag icon. Soft pill, §12.9. */}
            {selectedCount > 0 && (
              <div aria-live="polite" className="shrink-0 px-3 pt-2">
                {bagLookKey === lookKey ? (
                  <Link
                    href="/cart"
                    className="w-full h-11 px-5 rounded-full bg-[var(--fg-overlay-08)] text-[var(--foreground)] text-[15px] font-medium flex items-center justify-center gap-1.5"
                  >
                    <svg width="13" height="11" viewBox="0 0 12 10" fill="none" aria-hidden="true">
                      <path d="M1.5 5L4.5 8L10.5 1.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{t.inBag}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={shopTheLook}
                    className="w-full h-11 px-5 rounded-full bg-[var(--fg-overlay-08)] text-[var(--foreground)] text-[15px] font-medium flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                  >
                    <span>{t.shop} {totalText}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
            )}

          </div>
        </div>

      </div>

      {/* ── SAVE LOOK — a window on desktop, a sheet on phones ────────────
          The look's picture with its photo menu — shoot it again in another
          style, or download it — and the fields of My looks → Edit info: name
          with Suggest, description, styles, seasons, who it is for. Saving
          offered a name, seasons and "For" only; anything else, or another
          shot, meant saving first and editing the look in My looks (CEO,
          2026-10-29). Both layouts are mounted; CSS shows one. */}
      {(() => {
        if (!showNameModal) return null;
        const pictureContent = (
          <>
            {generatedImage ? (
              // The whole photo, never cropped: it is what is being approved.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={generatedImage} alt={t.lookPreview} className="absolute inset-0 w-full h-full object-contain" />
            ) : (
              <div className="absolute inset-0 flex flex-col gap-px bg-gray-200">
                {(() => {
                  const frames = SLOTS
                    .filter(s => selection[s.id] != null)
                    .map(s => {
                      const p = selection[s.id]!;
                      const variantId = variantOverrides[s.id];
                      const activeVariant = variantId ? p.variants?.find(v => v.id === variantId) : null;
                      const colorKey = colorImageOverrides[s.id];
                      const shown = displayedProduct(p, {
                        variant: activeVariant,
                        colorImages: colorKey ? p.colorImages?.[colorKey] : null,
                      });
                      return { imageUrl: shown.imageUrl, name: shown.name };
                    });
                  const n = frames.length;
                  const cell = (f: { imageUrl?: string; name: string }, key: string, pad = "p-2") => (
                    <div key={key} className="relative overflow-hidden flex-1 bg-white">
                      {f.imageUrl && (
                        <ProductImage src={f.imageUrl} alt={f.name} fill sizes={n === 1 ? LOOK_PHOTO_SIZES : LOOK_HALF_PHOTO_SIZES} className={`object-contain ${pad}`} />
                      )}
                    </div>
                  );
                  if (n === 0) return <div className="absolute inset-0 flex items-center justify-center"><span className="font-mono text-[9px] uppercase text-[var(--foreground-subtle)]">{t.noneSelected}</span></div>;
                  if (n === 1) return <div className="absolute inset-0 flex">{cell(frames[0], "f0", "p-4")}</div>;
                  if (n === 2) return <div className="absolute inset-0 flex gap-px bg-gray-200">{frames.map((f, i) => cell(f, `f${i}`))}</div>;
                  if (n === 3) return (
                    <div className="absolute inset-0 flex flex-col gap-px bg-gray-200">
                      <div className="flex gap-px bg-gray-200" style={{ flex: "0 0 60%" }}>{frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}</div>
                      <div className="relative overflow-hidden flex-1 bg-white">{frames[2].imageUrl && <ProductImage src={frames[2].imageUrl} alt={frames[2].name} fill sizes={LOOK_PHOTO_SIZES} className="object-contain p-2" />}</div>
                    </div>
                  );
                  if (n === 4) return (
                    <div className="absolute inset-0 flex flex-col gap-px bg-gray-200">
                      <div className="flex gap-px flex-1 bg-gray-200">{frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}</div>
                      <div className="flex gap-px flex-1 bg-gray-200">{frames.slice(2, 4).map((f, i) => cell(f, `f${i+2}`))}</div>
                    </div>
                  );
                  return (
                    <div className="absolute inset-0 flex flex-col gap-px bg-gray-200">
                      <div className="flex gap-px bg-gray-200" style={{ flex: "0 0 57%" }}>{frames.slice(0, 2).map((f, i) => cell(f, `f${i}`))}</div>
                      <div className="flex gap-px bg-gray-200" style={{ flex: "0 0 43%" }}>{frames.slice(2).map((f, i) => cell(f, `f${i+2}`, "p-1.5"))}</div>
                    </div>
                  );
                })()}
              </div>
            )}
            {generatedImage && (
              <span className="absolute top-3 left-3 z-10 text-[11px] font-semibold bg-white/80 text-black px-[9px] py-1 rounded-full md:font-mono md:text-[8px] md:font-normal md:tracking-[0.18em] md:uppercase md:bg-black/55 md:text-white md:px-2 md:py-0.5 md:rounded-md backdrop-blur-sm">
                {look.style[activeStyle] ?? generationStyleLabel(activeStyle)}
              </span>
            )}
            <LookPhotoMenu
              open={photoMenu}
              onOpenChange={setPhotoMenu}
              hasImage={!!generatedImage}
              busy={generating ? "regenerate" : downloading ? "download" : null}
              error={photoError}
              onDownload={downloadPhoto}
              onRegenerate={reopenStylePicker}
            />
            {generating && <LookDrawing style={drawingStyle} />}
            {(generateError || photoError) && !generating && !photoMenu && (
              <p
                role="alert"
                className="absolute bottom-3 inset-x-3 z-20 rounded-xl bg-[var(--background)]/90 backdrop-blur-sm px-3 py-2 text-[13px] md:text-[11px] text-[var(--foreground)]"
              >
                {generateError ?? photoError}
              </p>
            )}
          </>
        );
        const details = (desktop: boolean) => (
          <LookDetailsFields
            value={lookDetails}
            onChange={setLookDetails}
            onSuggest={suggestCopy}
            namePlaceholder={t.namePlaceholder}
            onSubmit={() => { if (pendingLookName.trim()) void confirmSave(); }}
            autoFocusName={desktop}
          />
        );
        // Not while a photo is being drawn: it would land after the save.
        const saveDisabled = !pendingLookName.trim() || savingLook || generating;
        const saveLabel = generating ? t.drawing : savingLook ? t.saving : saveFailed ? t.retrySave : t.saveLook;
        const summary = `${t.pieces(selectedCount)} · ${totalText}`;
        return (
          <>
            <div
              className="fixed inset-0 z-[80] hidden md:flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
              {...nameBackdrop}
            >
              <m.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                ref={saveDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="save-look-title-desktop"
                className="bg-[var(--background)] border border-[var(--border)] rounded-2xl overflow-hidden w-full max-w-[860px] h-[min(90dvh,720px)] flex"
                onClick={e => e.stopPropagation()}
              >
                <div className="relative w-[46%] shrink-0 border-r border-[var(--border)] bg-[var(--surface)]">
                  {pictureContent}
                </div>
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 shrink-0">
                    <div className="min-w-0">
                      <h2 id="save-look-title-desktop" className="text-sm font-medium text-[var(--foreground)]">{t.saveLook}</h2>
                      <p className="mt-0.5 text-[11px] text-[var(--foreground-muted)]">{summary}</p>
                    </div>
                    <button
                      onClick={() => setShowNameModal(false)}
                      aria-label={t.close}
                      className="mt-0.5 text-[var(--foreground-subtle)] hover:text-[var(--foreground)] transition-colors"
                    >
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                        <path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto px-6">{details(true)}</div>
                  <div className="shrink-0 px-6 py-4 border-t border-[var(--border)]">
                    {saveFailed && (
                      <p role="alert" className="mb-2 text-[11px] text-[var(--foreground-muted)]">{t.saveFailed}</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowNameModal(false)}
                        className="flex-1 h-11 border border-[var(--border)] rounded-xl text-[11px] tracking-[0.14em] uppercase font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors"
                      >
                        {t.cancel}
                      </button>
                      <button
                        onClick={() => void confirmSave()}
                        disabled={saveDisabled}
                        className="flex-1 h-11 bg-[var(--foreground)] text-[var(--background)] rounded-xl text-[11px] tracking-[0.14em] uppercase font-bold disabled:opacity-40 hover:opacity-90 transition-opacity"
                      >
                        {saveLabel}
                      </button>
                    </div>
                  </div>
                </div>
              </m.div>
            </div>

            {/* Phones: a sheet from the bottom (docs/wiki/design-system.md §12.7). The
                picture is square, as in My looks' sheet; the fields scroll and
                the save button stays at the foot. */}
            <div className="md:hidden fixed inset-0 z-[80] flex flex-col justify-end">
              <div aria-hidden="true" className="ov-scrim absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNameModal(false)} />
              <section
                ref={saveSheetRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="save-look-title"
                className="ov-rise relative max-h-[calc(100%-56px)] rounded-t-3xl bg-[var(--surface)] flex flex-col pb-[calc(env(safe-area-inset-bottom)+16px)]"
              >
                <div aria-hidden="true" className="mx-auto mt-2 w-9 h-1 shrink-0 rounded-full bg-[var(--border-strong)]" />
                <div className="mt-1 px-4 flex items-center shrink-0">
                  <h2 id="save-look-title" className="flex-1 text-[18px] font-semibold text-[var(--foreground)]">{t.saveLook}</h2>
                  <button
                    onClick={() => setShowNameModal(false)}
                    aria-label={t.close}
                    className="-mr-2.5 w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground-muted)]"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4">
                  <div className="relative mt-1.5 w-full aspect-square rounded-2xl overflow-hidden bg-[var(--background)]">
                    {pictureContent}
                  </div>
                  <p className="mt-2.5 mb-[18px] text-[13px] text-[var(--foreground-muted)]">{t.inTotal(summary)}</p>
                  {details(false)}
                </div>
                <div className="shrink-0 px-4 pt-3">
                  {saveFailed && (
                    <p role="alert" className="mb-2 text-[13px] text-[var(--foreground-muted)]">{t.saveFailed}</p>
                  )}
                  <button
                    onClick={() => void confirmSave()}
                    disabled={saveDisabled}
                    className="w-full h-[50px] rounded-full bg-[var(--foreground)] text-[var(--background)] text-[16px] font-semibold disabled:opacity-40"
                  >
                    {saveLabel}
                  </button>
                </div>
              </section>
            </div>
          </>
        );
      })()}

      {/* ── MOBILE FILTERS BOTTOM SHEET ─────────────────────────────────────
          The sheet of docs/wiki/design-system.md §12.7 with the chips of §12.10 — the same
          shape as the catalogue's "Sort & filter" sheet. ───────────────────── */}
      {mobileFiltersOpen && (() => {
        const chip = (on: boolean) =>
          `relative h-9 min-w-11 px-3.5 rounded-full text-[13px] transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${
            on ? "bg-[var(--foreground)] text-[var(--background)] font-semibold" : "bg-[var(--fg-overlay-08)] text-[var(--foreground)]"
          }`;
        const label = "mb-2.5 text-[13px] text-[var(--foreground-muted)]";
        const brands = availableBrands.filter(b => !brandSearch || b.toLowerCase().includes(brandSearch.toLowerCase()));
        return (
          <div className="md:hidden fixed inset-0 z-[70] flex flex-col justify-end">
            <div aria-hidden="true" className="ov-scrim absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileFiltersOpen(false)} />
            <section
              ref={filtersSheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="builder-filters-title"
              className="ov-rise relative max-h-[calc(100%-56px)] rounded-t-3xl bg-[var(--surface)] flex flex-col pb-[calc(env(safe-area-inset-bottom)+16px)]"
            >
              <div aria-hidden="true" className="mx-auto mt-2 w-9 h-1 shrink-0 rounded-full bg-[var(--border-strong)]" />
              <div className="flex items-center pl-5 pr-2 shrink-0">
                <h2 id="builder-filters-title" className="flex-1 text-[18px] font-semibold text-[var(--foreground)]">{t.filters}</h2>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label={t.close}
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground-muted)]"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-4 space-y-[22px]">
                <section>
                  <h3 className={label}>{t.sortBy}</h3>
                  <div className="flex flex-wrap gap-2">
                    {([
                      { value: "featured", label: "Featured" },
                      { value: "new-in", label: "New in" },
                      { value: "price-asc", label: "Price: low to high" },
                      { value: "price-desc", label: "Price: high to low" },
                    ] as const).map(({ value, label: text }) => (
                      <button key={value} onClick={() => setSortBy(value)} aria-pressed={sortBy === value} className={chip(sortBy === value)}>
                        {t.sortLong[value] ?? text}
                      </button>
                    ))}
                  </div>
                </section>

                {/* Category: a group chip opens its pieces, as in the catalogue's sheet */}
                <section>
                  <h3 className={label}>{t.category}</h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => { setCatalogCategory(null); setSelectedSubcategories([]); }}
                      aria-pressed={selectedSubcategories.length === 0 && !catalogCategory}
                      className={chip(selectedSubcategories.length === 0 && !catalogCategory)}
                    >
                      {t.all}
                    </button>
                    {categoryGroups.map(group => {
                      const picked = group.items.filter(i => selectedSubcategories.includes(i.label)).length;
                      return (
                        <button
                          key={group.id}
                          aria-expanded={expandedCategoryGroups.has(group.id)}
                          onClick={() => setExpandedCategoryGroups(prev => {
                            const next = new Set(prev);
                            if (next.has(group.id)) next.delete(group.id); else next.add(group.id);
                            return next;
                          })}
                          className={chip(picked > 0)}
                        >
                          {cat(group.label)}{picked > 0 && <span className="ml-1 opacity-60">{picked}</span>}
                        </button>
                      );
                    })}
                  </div>
                  {categoryGroups.filter(g => expandedCategoryGroups.has(g.id)).map(group => {
                    const groupLabels = group.items.map(i => i.label);
                    const viewAllChecked = groupLabels.every(l => selectedSubcategories.includes(l));
                    return (
                      <div key={group.id} className="mt-3.5">
                        <p className="mb-2 text-[12px] text-[var(--foreground-muted)]">{cat(group.label)}</p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => {
                              setCatalogCategory(null);
                              setSelectedSubcategories(prev =>
                                viewAllChecked ? prev.filter(l => !groupLabels.includes(l)) : [...new Set([...prev, ...groupLabels])]
                              );
                            }}
                            aria-pressed={viewAllChecked}
                            className={chip(viewAllChecked)}
                          >
                            {t.allOf(cat(group.label))}
                          </button>
                          {group.items.map(item => {
                            const isChecked = selectedSubcategories.includes(item.label);
                            return (
                              <button
                                key={item.label}
                                onClick={() => {
                                  setCatalogCategory(null);
                                  setSelectedSubcategories(prev =>
                                    isChecked ? prev.filter(l => l !== item.label) : [...prev, item.label]
                                  );
                                }}
                                aria-pressed={isChecked}
                                className={chip(isChecked)}
                              >
                                {cat(item.label)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </section>

                <section>
                  <label className="block">
                    <span className="flex items-center justify-between text-[13px] text-[var(--foreground-muted)]">
                      {t.priceUpTo}
                      <span className="text-[15px] font-medium text-[var(--foreground)]">
                        {maxPrice !== null && maxPrice < 2000 ? dollars(maxPrice) : `${dollars(2000)}+`}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={2000}
                      step={50}
                      value={maxPrice ?? 2000}
                      onChange={e => {
                        const val = Number(e.target.value);
                        setMaxPrice(val >= 2000 ? null : val === 0 ? 1 : val);
                      }}
                      aria-label={t.maxPrice}
                      className="mt-2 w-full h-11 cursor-pointer"
                      style={{ accentColor: "var(--foreground)" }}
                    />
                  </label>
                </section>

                <section>
                  <h3 className={label}>{t.gender}</h3>
                  <div className="flex flex-wrap gap-2">
                    {([null, "men", "women", "unisex"] as (Gender | null)[]).map(g => (
                      <button key={g ?? "all"} onClick={() => setSelectedGender(g)} aria-pressed={selectedGender === g} className={chip(selectedGender === g)}>
                        {g === null ? t.all : genderName(g)}
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className={label}>{t.style}</h3>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setFilterStyles([])} aria-pressed={filterStyles.length === 0} className={chip(filterStyles.length === 0)}>{t.all}</button>
                    {STYLE_KEYWORD_LIST.map(st => (
                      <button key={st} onClick={() => toggleFilterStyle(st)} aria-pressed={filterStyles.includes(st)} className={chip(filterStyles.includes(st))}>
                        {styleName(st)}
                      </button>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className={label}>{t.colour}</h3>
                  <div className="flex flex-wrap -mx-1.5">
                    {availableColors.map(({ name, hex }) => {
                      const isActive = selectedColors.includes(name);
                      return (
                        <button
                          key={name}
                          onClick={() => setSelectedColors(prev => isActive ? prev.filter(c => c !== name) : [...prev, name])}
                          aria-label={colorName(name)}
                          aria-pressed={isActive}
                          className="w-11 h-11 flex items-center justify-center"
                        >
                          <span
                            className="w-[30px] h-[30px] rounded-full"
                            style={{
                              background: hex === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : hex,
                              boxShadow: isActive ? "0 0 0 2px var(--surface), 0 0 0 3.5px var(--foreground)" : "0 0 0 1px var(--border)",
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section>
                  <h3 className={label}>{t.brand}</h3>
                  <input
                    type="search"
                    value={brandSearch}
                    onChange={e => setBrandSearch(e.target.value)}
                    placeholder={t.searchBrandsShort}
                    aria-label={t.searchBrandsShort}
                    className="w-full h-12 px-3.5 rounded-2xl bg-[var(--fg-overlay-08)] text-base text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] outline-none! focus-visible:shadow-[inset_0_0_0_1px_var(--foreground)] [&::-webkit-search-cancel-button]:hidden"
                  />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {brands.map(brand => {
                      const isActive = selectedBrands.includes(brand);
                      return (
                        <button
                          key={brand}
                          onClick={() => setSelectedBrands(prev => isActive ? prev.filter(b => b !== brand) : [...prev, brand])}
                          aria-pressed={isActive}
                          className={chip(isActive)}
                          translate="no"
                        >
                          {brand}
                        </button>
                      );
                    })}
                  </div>
                  {brands.length === 0 && <p className="mt-1 text-[13px] text-[var(--foreground-muted)]">{t.noBrands}</p>}
                </section>
              </div>

              <div className="shrink-0 px-5 pt-3 flex items-center gap-2.5">
                <button
                  onClick={() => { clearFilters(); }}
                  className="h-12 px-5 rounded-full bg-[var(--fg-overlay-08)] text-[15px] font-medium text-[var(--foreground)]"
                >
                  {t.clear}
                </button>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="flex-1 h-12 px-6 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold"
                >
                  {catalogue.total === null ? t.showPieces : t.showCount(formatCount(catalogTotal, locale), catalogTotal)}
                </button>
              </div>
            </section>
          </div>
        );
      })()}

      {/* ── MOBILE COLOR PICKER SHEET ───────────────────────────────────────
          Same sheet; the chosen colour carries a --foreground tick, not gold. */}
      {colorPickerSlot && colorPickerProduct && (() => {
        const slotProduct = colorPickerProduct;

        // Build unified list of color options from both variants and colorImages
        const variantSwatches = slotProduct.variants ?? [];
        const colorImageKeys = Object.keys(slotProduct.colorImages ?? {});
        const useVariants = variantSwatches.length > 1;
        const useColorImages = colorImageKeys.length > 1;

        // Current selections
        const activeVariantId = variantOverrides[colorPickerSlot] ?? slotProduct.id;
        const activeColorKey = colorImageOverrides[colorPickerSlot] ?? colorImageKeys[0];

        // Active display name shown in header
        const activeLabel = useVariants
          ? (variantSwatches.find(s => s.id === activeVariantId)?.colorName ?? slotProduct.name)
          : activeColorKey;

        const close = () => { setColorPickerSlot(null); setColorPickerProduct(null); };
        const tile = (isActive: boolean, key: string, img: string | undefined | null, name: string, hex: string | null, onPick: () => void) => (
          <button key={key} onClick={onPick} aria-pressed={isActive} className="shrink-0 w-[72px] flex flex-col items-center gap-1.5">
            <span
              className="relative w-[72px] h-[72px] overflow-hidden rounded-2xl bg-white"
              style={{ boxShadow: isActive ? "0 0 0 2px var(--surface), 0 0 0 3.5px var(--foreground)" : "inset 0 0 0 1px var(--border)" }}
            >
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt={name} className="w-full h-full object-contain p-1" />
              ) : hex ? (
                <span className="block w-full h-full" style={{ background: hex === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : hex }} />
              ) : null}
              {isActive && (
                <span aria-hidden="true" className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                </span>
              )}
            </span>
            <span className={`w-full truncate text-center text-[12px] leading-tight ${isActive ? "text-[var(--foreground)] font-medium" : "text-[var(--foreground-muted)]"}`}>{name}</span>
          </button>
        );

        return (
          <div className="md:hidden fixed inset-0 z-[65] flex flex-col justify-end">
            <div aria-hidden="true" className="ov-scrim absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={close} />
            <section
              ref={colourSheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="builder-colour-title"
              className="ov-rise relative rounded-t-3xl bg-[var(--surface)] px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+16px)]"
            >
              <div aria-hidden="true" className="mx-auto w-9 h-1 rounded-full bg-[var(--border-strong)]" />
              <div className="mt-1 flex items-start">
                <div className="flex-1 min-w-0 pt-2">
                  <p className="text-[13px] text-[var(--foreground-muted)]" translate="no">{slotProduct.brand}</p>
                  <h2 id="builder-colour-title" className="mt-0.5 text-[16px] font-semibold text-[var(--foreground)]" translate="no">{slotProduct.name}</h2>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-[14px] font-semibold text-[var(--foreground)]">{priceText(slotProduct)}</p>
                    {activeLabel && (
                      <span className="h-7 px-3 inline-flex items-center rounded-full bg-[var(--fg-overlay-08)] text-[12px] text-[var(--foreground)]">{activeLabel}</span>
                    )}
                  </div>
                </div>
                <button
                  onClick={close}
                  aria-label={t.closeColour}
                  className="-mr-2.5 w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--foreground-muted)]"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Variant swatches (separate product entries per color) */}
              {useVariants && (
                <div className="mt-4 -mx-5 px-5 py-1 flex gap-3 overflow-x-auto no-scrollbar">
                  {variantSwatches.map(swatch => tile(
                    activeVariantId === swatch.id, swatch.id, swatch.imageUrl, swatch.colorName, swatch.colorHex,
                    () => selectVariant(colorPickerSlot, swatch),
                  ))}
                </div>
              )}

              {/* colorImages swatches (multiple colorways within same product) */}
              {useColorImages && (
                <div className={`-mx-5 px-5 py-1 flex gap-3 overflow-x-auto no-scrollbar ${useVariants ? "mt-3 pt-3 shadow-[inset_0_1px_0_var(--border)]" : "mt-4"}`}>
                  {colorImageKeys.map(color => tile(
                    activeColorKey === color, color, slotProduct.colorImages![color]?.[0], color, null,
                    () => { setColorImageOverrides(prev => ({ ...prev, [colorPickerSlot]: color })); setSaved(false); },
                  ))}
                </div>
              )}
            </section>
          </div>
        );
      })()}

      {/* ── Style picker modal ───────────────────────────────────────────────── */}
      {/* Shared with the saved page, which opens the same sheet to replace a
          look's photo. One implementation, so "the window from the builder" is
          literally that window. */}
      {/* Opened by Save, and again by the save dialog's "Regenerate photo";
          from the dialog it always leads back to it, a cancel included. A
          choice opens the dialog at once — the photo is drawn inside it. */}
      <StylePicker
        open={showStylePicker}
        onClose={() => {
          setShowStylePicker(false);
          if (pickerFromDialog) { setPickerFromDialog(false); setShowNameModal(true); }
        }}
        title={pickerFromDialog ? (generatedImage ? t.regenerate : t.generate) : t.saveLook}
        collage={{ label: t.withoutGeneration, hint: pickerFromDialog ? t.asCollage : t.saveAsCollage }}
        onCollage={() => { setGeneratedImage(null); setShowNameModal(true); }}
        onGenerate={(style, photo) => { setShowNameModal(true); void generateOutfit(style, photo); }}
      />

      {/* ── Generate error toast — the save dialog shows its own ─────────────── */}
      {generateError && !showNameModal && (
        <p className="fixed bottom-20 right-4 z-50 text-[11px] text-red-600 bg-[var(--background)] border border-red-300 px-3 py-2 shadow-md max-w-[260px]">
          {generateError}
        </p>
      )}

      {/* AI Stylist — always mounted so chat history persists on open/close.
          The site layout skips its own drawer here so this one can carry the
          builder surface and the current selection; it must therefore render at
          every breakpoint, or the header's AI button opens nothing on desktop. */}
      <StylistDrawer
        isOpen={stylistOpen}
        onClose={closeStylist}
        surface="builder"
        position="fixed"
        selection={selection}
        draft={stylistDraft}
      />

      {/* ── Upgrade modal (402 from /api/generate-outfit) ─────────────────────── */}
      <UpgradeModal prompt={upgradePrompt} onClose={() => setUpgradePrompt(null)} />

    </div>
  );
}
