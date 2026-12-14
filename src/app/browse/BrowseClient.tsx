"use client";

import { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore, useContext, type ReactNode } from "react";
import { m, AnimatePresence, PresenceContext } from "framer-motion";
import OutfitCard from "@/components/outfit/OutfitCard";
import ProductCard from "@/components/product/ProductCard";
import type { ColorGroup, Gender, Outfit, Product, ProductSwatch, Season, StyleKeyword } from "@/lib/types";
import { STYLE_KEYWORD_LIST, matchesStyles, styleLabel } from "@/lib/style-keywords";
import { SEASON_LIST, matchesSeasons, seasonLabel } from "@/lib/seasons";
import { matchesOutfitGender } from "@/lib/outfit-gender";
import { useCategoryTreeState } from "@/lib/hooks/useCategoryTree";
import dynamic from "next/dynamic";
import { useLikes } from "@/lib/context/likes-context";
import { track } from "@/lib/analytics/track";
import { useScrollLock } from "@/lib/hooks/useScrollLock";
import { useOverlayPresence } from "@/lib/hooks/useOverlayPresence";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import { entryView, entryVisit, loadedByBackForward, newVisit, saveView, stampEntry, type SavedView } from "./return-view";
import { DEFAULT_COLOR_GROUPS, FILTER_PARAM_NAMES, PAGE_SIZE, filtersFromParams, paramsFromFilters, piecesQuery, splitSubcategories, type SortOption, type View } from "./query";
import { DEFAULT_CATEGORY_GROUPS, type CategoryGroup } from "@/lib/categories";
import { useUser } from "@/components/auth/clerk-client";
import Link from "next/link";
import { useCataloguePages, useSettled } from "@/lib/catalogue/use-catalogue-pages";
import { useCardSize, useGridColumns, type CardSize } from "./card-size";
import type { CatalogueQuery, CataloguePage } from "@/lib/catalogue/query";
import { LONGEST_SEARCH, blankQuery } from "@/lib/catalogue/search";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { formatCount } from "@/lib/price";
import { defineDict, type Locale } from "@/lib/i18n/locale";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { ukCategory, ukColor, ukGender, ukOutfits, ukPieces, ukSeason, ukStyle } from "@/lib/i18n/catalog-uk";

// The stylist window is drawn only once it is opened (G2-164). Mounted closed
// it still put ~30 KB of code and a dozen effects into the page's hydration.
const StylistDrawer = dynamic(
  () => import("@/components/stylist/StylistDrawer").then((m) => m.StylistDrawer),
  { ssr: false },
);

export type { View, SortOption } from "./query";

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


/**
 * The catalogue's words in both languages (G2-105). Category, style, season and
 * gender names come from `lib/i18n/catalog-uk`; brand and colour names stay as
 * the catalogue has them.
 */
const BROWSE = defineDict({
  en: {
    title: "Browse",
    intro: "Clothes, shoes and bags from the stores we follow, in one place.",
    views: { pieces: "pieces", outfits: "outfits" } as Record<View, string>,
    /** The grid's heading, for screen readers only: the cards' names are h3. */
    gridHeading: { pieces: "Pieces", outfits: "Outfits" } as Record<View, string>,
    count: (n: number, view: View) => `${formatCount(n, "en")} ${view === "outfits" ? (n === 1 ? "outfit" : "outfits") : (n === 1 ? "piece" : "pieces")}`,
    forQuery: (q: string) => ` for “${q}”`,
    showCount: (n: number, view: View) => `Show ${formatCount(n, "en")} ${view === "outfits" ? (n === 1 ? "outfit" : "outfits") : (n === 1 ? "piece" : "pieces")}`,
    showing: (from: number, to: number, n: number, view: View) =>
      `Showing ${formatCount(from, "en")}–${formatCount(to, "en")} of ${formatCount(n, "en")} ${view === "outfits" ? "outfits" : "pieces"}`,
    show: "Show",
    search: "Search",
    searchView: (view: View) => `Search ${view}`,
    clearSearch: "Clear search",
    closeSearch: "Close search",
    cancel: "Cancel",
    filterSort: "Filter & sort",
    sortFilter: "Sort & filter",
    filterSortOn: (n: number) => (n > 0 ? `Filter and sort, ${n} on` : "Filter and sort"),
    close: "Close",
    closeFilters: "Close filters",
    sortBy: "Sort by",
    sort: { featured: "Featured", newest: "New in", "price-asc": "Price: low to high", "price-desc": "Price: high to low" } as Record<SortOption, string>,
    all: "All",
    selected: (n: number) => `${n} selected`,
    myLikes: "My Liked Items",
    onlyMyLikes: "Only my likes",
    signInLikes: "Sign in to see your likes",
    curatedByAi: "Curated by AI",
    aiOutfitsOnly: "AI outfits only",
    aiOnly: "AI Only",
    style: "Style",
    season: "Season",
    gender: "Gender",
    category: "Category",
    colors: "Colors",
    colour: "Colour",
    designer: "Designer",
    price: "Price",
    anyPrice: "Any price",
    under: (amount: string) => `Under ${amount}`,
    upTo: "Up to",
    maxPrice: "Maximum price",
    groupTypes: (open: boolean, group: string) => `${open ? "Hide" : "Show"} ${group.toLowerCase()} types`,
    showLess: "Show less",
    showFewer: "Show fewer",
    showMore: (n: number) => `Show ${n} more`,
    searchBrands: "Search brands…",
    searchDesigners: "Search designers",
    noBrands: "No brands found",
    noDesigners: "No designers found",
    clearFilters: "Clear filters",
    clear: "Clear",
    clearAll: "Clear all",
    remove: (label: string) => `Remove ${label}`,
    loadMore: "Show more",
    pages: "Pages",
    previousPage: "Previous page",
    nextPage: "Next page",
    pageFailed: "Couldn't load these pieces. Check your connection.",
    tryAgain: "Try again",
    loading: (view: View) => `Loading ${view}`,
    cardSize: "Card size",
    largeCards: "Large cards",
    smallCards: "Small cards",
    empty: {
      failedTitle: "Couldn’t load the catalogue",
      likesTitle: "Your likes are in your account",
      noneTitle: (view: View) => `No ${view} found`,
      failedText: "Check your connection and try again.",
      likesText: "Sign in to see your likes.",
      searchText: "Try another word or check the spelling.",
      filtersText: "Try adjusting your search or filters.",
      tryAgain: "Try again",
      signIn: "Sign in",
      clearSearch: "Clear search",
      clearAll: "Clear all filters",
    },
  },
  uk: {
    title: "Каталог",
    intro: "Одяг, взуття та сумки з магазинів, за якими ми стежимо, в одному місці.",
    views: { pieces: "речі", outfits: "образи" },
    gridHeading: { pieces: "Речі", outfits: "Образи" },
    count: (n: number, view: View) => `${formatCount(n, "uk")} ${view === "outfits" ? ukOutfits(n) : ukPieces(n)}`,
    forQuery: (q: string) => ` за запитом «${q}»`,
    showCount: (n: number, view: View) => `Показати ${formatCount(n, "uk")} ${view === "outfits" ? ukOutfits(n) : ukPieces(n)}`,
    showing: (from: number, to: number, n: number, view: View) =>
      `${formatCount(from, "uk")}–${formatCount(to, "uk")} з ${formatCount(n, "uk")} ${view === "outfits" ? ukOutfits(n) : ukPieces(n)}`,
    show: "Показати",
    search: "Пошук",
    searchView: (view: View) => (view === "outfits" ? "Пошук образів" : "Пошук речей"),
    clearSearch: "Очистити пошук",
    closeSearch: "Закрити пошук",
    cancel: "Скасувати",
    filterSort: "Фільтри й сортування",
    sortFilter: "Сортування й фільтри",
    filterSortOn: (n: number) => (n > 0 ? `Фільтри й сортування, увімкнено ${n}` : "Фільтри й сортування"),
    close: "Закрити",
    closeFilters: "Закрити фільтри",
    sortBy: "Сортування",
    sort: { featured: "Рекомендовані", newest: "Новинки", "price-asc": "Ціна: від низької", "price-desc": "Ціна: від високої" },
    all: "Усі",
    selected: (n: number) => `обрано ${n}`,
    myLikes: "Мої вподобання",
    onlyMyLikes: "Лише мої вподобання",
    signInLikes: "Увійдіть, щоб бачити свої вподобання",
    curatedByAi: "Добірка AI",
    aiOutfitsOnly: "Лише образи від AI",
    aiOnly: "Лише AI",
    style: "Стиль",
    season: "Сезон",
    gender: "Стать",
    category: "Категорія",
    colors: "Кольори",
    colour: "Колір",
    designer: "Бренд",
    price: "Ціна",
    anyPrice: "Будь-яка ціна",
    under: (amount: string) => `До ${amount}`,
    upTo: "До",
    maxPrice: "Найвища ціна",
    groupTypes: (open: boolean, group: string) => `${open ? "Сховати" : "Показати"} види: ${group.toLowerCase()}`,
    showLess: "Згорнути",
    showFewer: "Згорнути",
    showMore: (n: number) => `Показати ще ${n}`,
    searchBrands: "Пошук брендів…",
    searchDesigners: "Пошук брендів",
    noBrands: "Брендів не знайдено",
    noDesigners: "Брендів не знайдено",
    clearFilters: "Скинути фільтри",
    clear: "Скинути",
    clearAll: "Скинути все",
    remove: (label: string) => `Прибрати: ${label}`,
    loadMore: "Показати ще",
    pages: "Сторінки",
    previousPage: "Попередня сторінка",
    nextPage: "Наступна сторінка",
    pageFailed: "Не вдалося завантажити ці речі. Перевірте з’єднання.",
    tryAgain: "Спробувати ще",
    loading: (view: View) => (view === "outfits" ? "Завантажуємо образи" : "Завантажуємо речі"),
    cardSize: "Розмір карток",
    largeCards: "Великі картки",
    smallCards: "Малі картки",
    empty: {
      failedTitle: "Не вдалося завантажити каталог",
      likesTitle: "Ваші вподобання — в акаунті",
      noneTitle: (view: View) => (view === "outfits" ? "Образів не знайдено" : "Речей не знайдено"),
      failedText: "Перевірте з’єднання і спробуйте ще раз.",
      likesText: "Увійдіть, щоб бачити свої вподобання.",
      searchText: "Спробуйте інше слово або перевірте написання.",
      filtersText: "Змініть пошук або фільтри.",
      tryAgain: "Спробувати ще",
      signIn: "Увійти",
      clearSearch: "Очистити пошук",
      clearAll: "Скинути всі фільтри",
    },
  },
});
type BrowseWords = typeof BROWSE.en;

/** Names of categories, styles, seasons and genders in the reader's language. */
function labelsFor(locale: Locale) {
  const uk = locale === "uk";
  return {
    category: (label: string) => (uk ? ukCategory(label) : label),
    style: (s: string) => (uk ? ukStyle(s) : styleLabel(s)),
    season: (s: Season) => (uk ? ukSeason(s) : seasonLabel(s)),
    gender: (g: string) => (uk ? ukGender(g) : g.charAt(0).toUpperCase() + g.slice(1)),
    color: (name: string) => (uk ? ukColor(name) : name),
  };
}

/** A removable filter. Below md it is the soft 32px chip of docs/wiki/design-system.md §12.10. */
function ActiveChip({
  label,
  onRemove,
  name = false,
}: {
  label: string;
  onRemove: () => void;
  /** A brand: kept as written in every language. */
  name?: boolean;
}) {
  const t = useDict(BROWSE);
  return (
    <button
      onClick={onRemove}
      aria-label={t.remove(label)}
      className="flex items-center gap-1.5 h-8 pl-3 pr-2.5 md:h-auto rounded-full bg-[var(--fg-overlay-08)] md:bg-transparent md:hover:bg-[var(--fg-overlay-05)] text-[13px] md:text-[9px] md:tracking-[0.10em] md:uppercase md:border md:border-[var(--foreground)] text-[var(--foreground)] md:px-2.5 md:py-1 transition-colors duration-200 capitalize"
    >
      {name ? <span translate="no">{label}</span> : label}
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="md:hidden" aria-hidden="true">
        <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <svg width="7" height="7" viewBox="0 0 7 7" fill="none" className="hidden md:block">
        <path
          d="M1 1L6 6M6 1L1 6"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

/* ── Phone filter sheet pieces (docs/wiki/design-system.md §12.7, §12.10) ── */

const SORT_CHOICES: SortOption[] = ["featured", "newest", "price-asc", "price-desc"];

const PRICE_CHOICES: { max: number | null; amount: string | null }[] = [
  { max: null, amount: null },
  { max: 200, amount: "$200" },
  { max: 500, amount: "$500" },
  { max: 1000, amount: "$1k" },
  { max: 2000, amount: "$2k" },
];

function SheetSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-[13px] text-[var(--foreground-muted)]">{title}</h3>
      {children}
    </section>
  );
}

/** 36px to the eye, 44px to the finger: the hit area reaches 4px above and below. */
function SheetChip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`relative h-9 min-w-11 px-3.5 rounded-full text-[13px] transition-colors duration-150 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${
        on ? "bg-[var(--foreground)] text-[var(--background)] font-semibold" : "bg-[var(--fg-overlay-08)] text-[var(--foreground)]"
      }`}
    >
      {children}
    </button>
  );
}

function SheetToggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={onChange}
      className="w-full h-[52px] px-3.5 rounded-2xl bg-[var(--fg-overlay-08)] flex items-center justify-between text-[15px] text-[var(--foreground)]"
    >
      {label}
      <span className={`relative w-11 h-[26px] rounded-full transition-colors duration-200 ${on ? "bg-[var(--foreground)]" : "bg-[var(--border-strong)]"}`}>
        <span className={`absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-[var(--background)] transition-transform duration-200 ${on ? "translate-x-[18px]" : ""}`} />
      </span>
    </button>
  );
}

/* ── Main page ── */

/**
 * What the server hands the catalogue (app/browse/page.tsx): the lists it read
 * and the query string of the request. Rendering from these, the first HTML
 * already holds the product grid — for a crawler too, which can't fetch /api/
 * (robots.txt) — and the filters a link asks for, so nothing flashes from the
 * full catalogue to the filtered one when the page wakes up. A list the server
 * could not read is left out and the client fetches it as before.
 */
export interface BrowseInitial {
  /**
   * The first screen of pieces for the link's filters, as the server answered
   * the query (app/browse/query.ts) — its cards, the count and the brands.
   * Every later page is fetched from /api/products/list.
   */
  pieces?: { query: CatalogueQuery; page: CataloguePage; offset?: number };
  outfits?: Outfit[];
  colorGroups?: ColorGroup[];
  /**
   * The category tree the server expanded a `?cat=` link by (G2-125): the
   * page starts from the same subcategories, so its count is the server's.
   */
  categoryGroups?: CategoryGroup[];
  /** The request's query string: the filters the link asks for (query.ts). */
  search: string;
}

const subscribeNever = () => () => {};

/**
 * A catalogue address with the visit's own parameters (utm_*, gclid, fbclid…)
 * kept after ours: analytics reads the visit's source from them.
 */
function withExtras(address: string): string {
  const extras = new URLSearchParams(location.search);
  for (const name of FILTER_PARAM_NAMES) extras.delete(name);
  const rest = extras.toString();
  return rest ? `${address}${address.includes("?") ? "&" : "?"}${rest}` : address;
}

/**
 * Back from a piece, the catalogue opens where it was left (return-view.ts).
 * A client render (Back within the page) mounts it with that view at once. A
 * page loaded by Back first hydrates as the server rendered it, then remounts
 * with the view before anything is painted.
 */
export default function BrowseClient({ initial }: { initial: BrowseInitial }) {
  // False while hydrating, as on the server; true in a client render.
  const client = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [restore, setRestore] = useState<SavedView | null>(() => (client ? entryView() : null));
  // Back or Forward to an entry of other filters (a filter changed after a
  // page was picked, G2-171): the catalogue starts again from that address.
  const [reopened, setReopened] = useState<{ search: string; n: number } | null>(null);
  const reopen = useCallback(() => {
    setRestore(null);
    setReopened((r) => ({ search: location.search.replace(/^\?/, ""), n: (r?.n ?? 0) + 1 }));
  }, []);
  const hydrated = useRef(!client);
  // Read once: the catalogue it replaces saves its own view as it unmounts.
  const loadedView = useRef<SavedView | null | undefined>(undefined);
  useLayoutEffect(() => {
    if (!hydrated.current || !loadedByBackForward()) return;
    if (loadedView.current === undefined) loadedView.current = entryView();
    // The server's render first, then the saved view.
    if (loadedView.current) setRestore(loadedView.current);
  }, []);
  return (
    <Catalogue
      key={reopened ? `reopened-${reopened.n}` : restore ? "restored" : "fresh"}
      initial={reopened ? { ...initial, search: reopened.search } : initial}
      restore={reopened ? null : restore}
      onReopen={reopen}
    />
  );
}

function Catalogue({ initial, restore, onReopen }: { initial: BrowseInitial; restore: SavedView | null; onReopen: () => void }) {
  const t = useDict(BROWSE);
  const { locale } = useLocale();
  const L = labelsFor(locale);
  // Computed once: every filter below starts from it, on the server and in the
  // browser alike, so the two renders agree.
  const [fromUrl] = useState(() =>
    filtersFromParams(
      new URLSearchParams(initial.search),
      initial.colorGroups ?? DEFAULT_COLOR_GROUPS,
      initial.categoryGroups ?? DEFAULT_CATEGORY_GROUPS,
    ),
  );
  const [view, setView] = useState<View>(restore?.view ?? fromUrl.view);
  const [searchQuery, setSearchQuery] = useState((restore?.search ?? fromUrl.search).slice(0, LONGEST_SEARCH));
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const [cardSize, setCardSize] = useCardSize();
  // The bar over the grid sticks right under the site header. The header is
  // measured, not assumed, so a taller or shorter header keeps the bar flush.
  const [stickyTop, setStickyTop] = useState(0);
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const update = () => setStickyTop(header.getBoundingClientRect().height);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(header);
    return () => ro.disconnect();
  }, []);
  const [stylistOpen, setStylistOpen] = useState(false);

  // Report search terms (debounced) so the admin analytics "Search Terms"
  // list has data — fires once the user stops typing for a second.
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const id = setTimeout(() => track("search", { query: q }), 1000);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const [sort, setSort] = useState<SortOption>(restore?.sort ?? fromUrl.sort);
  const [sortOpen, setSortOpen] = useState(true);
  // The page is in the address (G2-171): a reload or a link opens it.
  const [page, setPage] = useState(restore?.page ?? fromUrl.page);
  // Pages appended below the current one via "Show more". Reset whenever the
  // page or the filters change, so it never silently carries over.
  const [extraPages, setExtraPages] = useState(restore?.extraPages ?? 0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Phones get a bottom sheet instead of the side drawer; it plays its exit.
  // One filter dialog in the page at a time (G2-173): the drawer from `md:` up,
  // the sheet below it — the other is not rendered, not just hidden by CSS.
  const wide = useMediaQuery("(width >= 48rem)");
  const sheetOv = useOverlayPresence(filtersOpen && !wide);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);
  const [likedOnly, setLikedOnly] = useState(restore?.likedOnly ?? false);
  const { likedProducts } = useLikes();
  // A guest's likes live in this browser only: "Only my likes" asks them to sign in.
  const { isLoaded: authLoaded, isSignedIn } = useUser();
  const guestLikes = likedOnly && authLoaded && !isSignedIn;

  const sheetRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  // Phone sheet or desktop drawer: focus goes in, stays in, Escape closes, and
  // focus returns to the Filters button (G2-101).
  useDialogFocus(filtersOpen, {
    containers: [sheetRef, sidebarRef],
    initialFocus: sheetCloseRef,
    onEscape: () => setFiltersOpen(false),
  });

  // Lock background scroll while the filter sidebar is open
  useScrollLock(filtersOpen);

  const [catalogOutfits, setCatalogOutfits] = useState<Outfit[]>(initial.outfits ?? []);
  const [loadingOutfits, setLoadingOutfits] = useState(!initial.outfits);
  // A failed load is an error, not an empty catalogue: phones say so and offer
  // "Try again", which bumps the attempt and re-runs the fetch.
  const [outfitsFailed, setOutfitsFailed] = useState(false);
  const [outfitsAttempt, setOutfitsAttempt] = useState(0);
  const [colorGroups, setColorGroups] = useState<ColorGroup[]>(initial.colorGroups ?? DEFAULT_COLOR_GROUPS);

  // The server's lists are the first load; the client fetches only what it
  // didn't get, or again when "Try again" bumps the attempt.
  const hasOutfits = Boolean(initial.outfits);
  const hasColorGroups = Boolean(initial.colorGroups);

  // The server writes the outfits into the page on the outfits tab only
  // (G2-142). On the pieces tab they are fetched once the page is idle, so the
  // tab still opens at once, or straight away when it is opened first.
  // Once asked for, they stay asked for: going back and forth between the
  // tabs before the page is idle fetches them once.
  const [outfitsIdle, setOutfitsIdle] = useState(false);
  const outfitsAsked = useRef(false);
  const outfitsDue = !hasOutfits && (outfitsIdle || view === "outfits");
  useEffect(() => {
    if (hasOutfits) return;
    const due = () => setOutfitsIdle(true);
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(due, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(due, 2000);
    return () => window.clearTimeout(id);
  }, [hasOutfits]);

  useEffect(() => {
    if (outfitsAttempt === 0 && (!outfitsDue || outfitsAsked.current)) return;
    outfitsAsked.current = true;
    fetch("/api/outfits")
      .then((r) => { if (!r.ok) throw new Error(`outfits ${r.status}`); return r.json(); })
      .then((d) => { if (!Array.isArray(d)) throw new Error("outfits: not a list"); setCatalogOutfits(d); setOutfitsFailed(false); })
      .catch(() => setOutfitsFailed(true))
      .finally(() => setLoadingOutfits(false));
  }, [outfitsAttempt, outfitsDue]);

  // The colour list is the live one: from the server, or once this fetch answers.
  const [colorsLive, setColorsLive] = useState(hasColorGroups);
  useEffect(() => {
    if (hasColorGroups) return;
    fetch("/api/color-groups")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setColorGroups(d); })
      .catch(() => {})
      .finally(() => setColorsLive(true));
  }, [hasColorGroups]);

  /* Filters */
  const [selectedBrands, setSelectedBrands] = useState<string[]>(restore?.brands ?? fromUrl.brands);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>(restore?.subcategories ?? fromUrl.subcategories);
  const [expandedCategoryGroups, setExpandedCategoryGroups] = useState<Set<string>>(new Set());
  const [selectedGender, setSelectedGender] = useState<Gender | null>(restore ? restore.gender : fromUrl.gender);
  const [genderOpen, setGenderOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(restore ? restore.maxPrice : fromUrl.maxPrice);
  const [selectedColorGroupIds, setSelectedColorGroupIds] = useState<number[]>(restore?.colorGroupIds ?? fromUrl.colorGroupIds);
  const [aiOnly, setAiOnly] = useState(restore?.aiOnly ?? fromUrl.aiOnly);
  // Styles, for pieces and outfits alike: the same five tags the catalogue
  // files both under. Any one picked is enough.
  const [selectedStyles, setSelectedStyles] = useState<StyleKeyword[]>(restore?.styles ?? fromUrl.styles);
  const [styleOpen, setStyleOpen] = useState(false);
  // Seasons, outfits only. Any one picked is enough, and an outfit for every
  // season answers to each (lib/seasons). Replaced the occasion filter, which
  // styles cover (CEO, 2026-10-27).
  const [selectedSeasons, setSelectedSeasons] = useState<Season[]>(restore?.seasons ?? fromUrl.seasons);
  const [seasonOpen, setSeasonOpen] = useState(false);
  // A ?color= link names a colour group, but the groups arrive from the API —
  // hold the names until they do, then resolve them to ids.
  // A restored view saved them resolved.
  const [pendingColorNames, setPendingColorNames] = useState<string[]>(restore ? [] : fromUrl.pendingColorNames);
  // Same for ?cat=: it names a group in a tree the admin panel edits. The
  // first render expands it by the built-in tree; the live tree decides.
  const [pendingCategoryGroups, setPendingCategoryGroups] = useState<string[]>(restore ? [] : fromUrl.categoryGroupIds);

  // The filter tree is the shared one, so a breadcrumb that links to
  // ?category=bottoms always names a group this list actually has.
  const { groups: categoryGroups, loaded: treeLoaded } = useCategoryTreeState();
  const browseCategoryGroups = useMemo(
    () => categoryGroups.map((g) => ({ ...g, icon: CATEGORY_ICONS[g.id] })),
    [categoryGroups],
  );

  // A colour or category group the starting lists didn't know (filtersFromParams)
  // is resolved here once the live list arrives — the admin panel edits both.
  /* eslint-disable react-hooks/set-state-in-effect */
  // A name the live list doesn't have (an old link, a renamed group) is
  // dropped, so it can't hold the address back for good.
  useEffect(() => {
    if (pendingColorNames.length === 0 || !colorsLive) return;
    const ids = pendingColorNames
      .map((name) => colorGroups.find((g) => g.name.toLowerCase() === name.toLowerCase())?.id)
      .filter((id): id is number => id !== undefined);
    if (ids.length) setSelectedColorGroupIds((p) => [...new Set([...p, ...ids])]);
    setPendingColorNames([]);
  }, [pendingColorNames, colorGroups, colorsLive]);

  // A whole group from the link, by the live tree: the subcategories it was
  // first expanded by out, the live ones in, so `cat=tops` stays one choice
  // when the admin panel has added a subcategory to Tops. The server already
  // expanded it by the live tree (G2-125); then the two agree and the
  // selection — and the query, and the count — stays as the server made it.
  useEffect(() => {
    if (pendingCategoryGroups.length === 0 || !treeLoaded) return;
    const labelsOf = (tree: readonly CategoryGroup[]) =>
      tree.filter((g) => pendingCategoryGroups.includes(g.id)).flatMap((g) => g.items.map((i) => i.label));
    const first = labelsOf(initial.categoryGroups ?? DEFAULT_CATEGORY_GROUPS);
    const live = labelsOf(categoryGroups);
    const same = first.length === live.length && live.every((l) => first.includes(l));
    if (!same) {
      setSelectedSubcategories((p) => [...new Set([...p.filter((l) => !first.includes(l)), ...live])]);
    }
    setPendingCategoryGroups([]);
  }, [pendingCategoryGroups, categoryGroups, treeLoaded, initial.categoryGroups]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const [brandSearch, setBrandSearch] = useState("");
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [brandsOpen, setBrandsOpen] = useState(false);

  /* Togglers */
  const toggleBrand = (b: string) =>
    setSelectedBrands((p) => (p.includes(b) ? p.filter((x) => x !== b) : [...p, b]));
  const toggleSubcategory = (label: string) =>
    setSelectedSubcategories(p => p.includes(label) ? p.filter(x => x !== label) : [...p, label]);

  // A category is a choice of its own (G2-91): tapping "Tops" picks every top
  // and opens its subcategories next to it; tapping it again drops them.
  const isWholeGroup = (group: CategoryGroup) =>
    group.items.length > 0 && group.items.every((i) => selectedSubcategories.includes(i.label));
  const pickGroup = (group: CategoryGroup) => {
    const labels = group.items.map((i) => i.label);
    const whole = isWholeGroup(group);
    setSelectedSubcategories((p) => whole ? p.filter((l) => !labels.includes(l)) : [...new Set([...p, ...labels])]);
    setExpandedCategoryGroups((prev) => {
      const next = new Set(prev);
      if (whole) next.delete(group.id); else next.add(group.id);
      return next;
    });
  };
  // Under a whole category, a subcategory narrows it to that one; otherwise
  // it is added or taken away.
  const pickSubcategory = (group: CategoryGroup, label: string) => {
    if (!isWholeGroup(group)) return toggleSubcategory(label);
    const labels = group.items.map((i) => i.label);
    setSelectedSubcategories((p) => [...p.filter((l) => !labels.includes(l)), label]);
  };
  const removeGroup = (group: CategoryGroup) => {
    const labels = group.items.map((i) => i.label);
    setSelectedSubcategories((p) => p.filter((l) => !labels.includes(l)));
  };
  const toggleSeason = (season: Season) =>
    setSelectedSeasons((p) => (p.includes(season) ? p.filter((x) => x !== season) : [...p, season]));

  const toggleStyle = (s: StyleKeyword) =>
    setSelectedStyles((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));

  const toggleColorGroup = (id: number) =>
    setSelectedColorGroupIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  // Shared by the desktop pill and the phone toggle: a new view starts unfiltered.
  const switchView = (v: View) => {
    if (v === view) return;
    setView(v);
    setSelectedBrands([]); setSelectedSubcategories([]); setSelectedSeasons([]);
    setSelectedColorGroupIds([]); setAiOnly(false); setMaxPrice(null);
    setSearchQuery(""); setSearchOpen(false); setSelectedStyles([]);
  };

  // A whole category is one filter, "Tops", not one per subcategory.
  const pickedCategories = useMemo(
    () => splitSubcategories(selectedSubcategories, categoryGroups),
    [selectedSubcategories, categoryGroups],
  );
  const activeFiltersCount =
    selectedBrands.length +
    pickedCategories.groups.length + pickedCategories.singles.length +
    selectedSeasons.length +
    selectedColorGroupIds.length +
    (selectedGender !== null ? 1 : 0) +
    (maxPrice !== null ? 1 : 0) +
    (aiOnly ? 1 : 0) +
    (likedOnly ? 1 : 0) +
    selectedStyles.length;

  const clearAll = () => {
    setSelectedBrands([]);
    setSelectedSubcategories([]);
    setExpandedCategoryGroups(new Set());
    setSelectedSeasons([]);
    setSelectedGender(null);
    setMaxPrice(null);
    setSelectedColorGroupIds([]);
    setAiOnly(false);
    setLikedOnly(false);
    setSearchQuery("");
    setSelectedStyles([]);
  };

  /* Filtered data */
  // The pieces are filtered, sorted and paged by the server (G2-56): the page
  // asks for the cards it shows, from the first on the page up to the last
  // "Show more" appended.
  const searchSettled = useSettled(searchQuery);
  const pieces = useMemo(
    () => piecesQuery({
      search: searchSettled, brands: selectedBrands, subcategories: selectedSubcategories,
      gender: selectedGender, maxPrice, colorGroupIds: selectedColorGroupIds, styles: selectedStyles, sort,
    }),
    [searchSettled, selectedBrands, selectedSubcategories, selectedGender, maxPrice, selectedColorGroupIds, selectedStyles, sort],
  );
  const [brandList, setBrandList] = useState<string[]>(initial.pieces?.page.brands ?? []);
  // One object for the mount: the server's answer is used once (use-catalogue-pages).
  const [initialPieces] = useState(() => (initial.pieces ? { ...initial.pieces, offset: initial.pieces.offset ?? 0 } : null));
  // A page ends on a full row (G2-136). Twenty cards don't fill rows of 3 or 7,
  // so the last row of the grid was short, and every "Show more" carried the gap
  // down the page. Each page edge is rounded up to the next full row instead:
  // 7 a row, page 1 is cards 1–21 and page 2 starts at 22, so no card is
  // skipped or shown twice. The server and the first paint don't know the
  // screen and keep the plain 20; the chunks fetched stay 20 either way.
  const columns = useGridColumns(cardSize);
  const toFullRow = (n: number) => (columns ? Math.ceil(n / columns) * columns : n);
  const pageStart = toFullRow((page - 1) * PAGE_SIZE);
  const pageEnd = toFullRow((page + extraPages) * PAGE_SIZE);
  const piecesPages = useCataloguePages(pieces, {
    chunk: PAGE_SIZE,
    start: pageStart,
    end: pageEnd,
    facets: brandList.length === 0,
    liked: likedOnly ? likedProducts : null,
    initial: initialPieces,
    enabled: view === "pieces",
  });
  // Every brand in the catalogue: one list, whatever the filters.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (brandList.length === 0 && piecesPages.brands?.length) setBrandList(piecesPages.brands);
  }, [brandList.length, piecesPages.brands]);
  /* eslint-enable react-hooks/set-state-in-effect */
  // A product with no brand gives an empty name: no empty button at the top of the list.
  const BRANDS = useMemo(() => brandList.filter((b) => b.trim() !== ""), [brandList]);
  const loadingProducts = piecesPages.loading;
  const productsFailed = piecesPages.failed;

  const filteredOutfits = useMemo(() => {
    const q = searchQuery.toLowerCase();
    // Only signs ("<>&"): nothing to look for, so nothing found (G2-173), as pieces.
    if (blankQuery(q)) return [];
    let r = catalogOutfits
      .filter((o) => matchesSeasons(o.seasons, selectedSeasons))
      .filter((o) => matchesOutfitGender(o, selectedGender))
      .filter((o) => !aiOnly || o.isAIGenerated)
      .filter(
        (o) =>
          maxPrice === null || o.totalPriceMin <= maxPrice
      )
      .filter((o) => matchesStyles(o.styleKeywords, selectedStyles))
      .filter(
        (o) =>
          !q ||
          o.name.toLowerCase().includes(q) ||
          o.styleKeywords.some((k) => k.toLowerCase().includes(q)) ||
          (o.seasons ?? []).some((season) => season.includes(q))
      );

    if (sort === "price-asc")
      r = [...r].sort((a, b) => a.totalPriceMin - b.totalPriceMin);
    else if (sort === "price-desc")
      r = [...r].sort((a, b) => b.totalPriceMax - a.totalPriceMax);
    return r;
  }, [catalogOutfits, selectedSeasons, selectedGender, aiOnly, maxPrice, selectedStyles, searchQuery, sort]);

  // With a colour picked, a piece can be several cards, one per matching
  // colour (lib/catalogue/query): the server says which colour each opens on.
  type DisplayItem = { product: Product; forcedVariant: ProductSwatch | null; key: string };
  const pagedItems = useMemo(
    (): DisplayItem[] =>
      piecesPages.items.map(({ product, variantId }) => ({
        product,
        forcedVariant: variantId ? product.variants?.find((v) => v.id === variantId) ?? null : null,
        key: variantId ? `${product.id}__${variantId}` : product.id,
      })),
    [piecesPages.items],
  );

  // The list the cards on screen belong to: the query, "liked only" and the
  // page. "Show more" only adds to it. When a load fails after this changed
  // (a new sort or filter), the cards on screen are the old list's: the error
  // goes over the grid, where the visitor looks, not under thousands of pixels
  // of old cards (G2-139).
  const gridKey = JSON.stringify([pieces, likedOnly, page]);
  const [shownGridKey, setShownGridKey] = useState(gridKey);
  if (!piecesPages.stale && !piecesPages.failed && !piecesPages.loading && shownGridKey !== gridKey) {
    setShownGridKey(gridKey);
  }
  const piecesFailed = view === "pieces" && piecesPages.failed && pagedItems.length > 0;
  const oldGridFailed = piecesFailed && shownGridKey !== gridKey;
  // Scrolled far down the old cards, the visitor would not see it: brought into view.
  const gridFailedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = gridFailedRef.current;
    if (!oldGridFailed || !el) return;
    const { top, bottom } = el.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) el.scrollIntoView({ block: "center" });
  }, [oldGridFailed]);

  const count =
    view === "outfits"
      ? filteredOutfits.length
      : piecesPages.shownTotal ?? 0;

  // Reset to page 1 whenever filters/sort/view change. Done while rendering
  // (React's "adjust state when inputs change" pattern) rather than in an
  // effect; the inputs are compared the way effect dependencies would be.
  const pageResetInputs = [sort, view, searchQuery, selectedBrands, selectedSubcategories, selectedSeasons, selectedGender, maxPrice, selectedColorGroupIds, aiOnly, selectedStyles];
  const [prevPageResetInputs, setPrevPageResetInputs] = useState(pageResetInputs);
  if (pageResetInputs.some((v, i) => !Object.is(v, prevPageResetInputs[i]))) {
    setPrevPageResetInputs(pageResetInputs);
    setPage(1);
    setExtraPages(0);
  }

  // A page counts only if it starts before the end: rounded to full rows, the
  // one before it can already reach the last card (41 cards, 7 a row: page 2
  // runs to card 42).
  const plainPages = Math.ceil(count / PAGE_SIZE);
  const totalPages = plainPages > 1 && toFullRow((plainPages - 1) * PAGE_SIZE) >= count ? plainPages - 1 : plainPages;
  // That last page, left empty by a new row width (card size switched, phone
  // turned): back to the page that now ends the list.
  if (count > 0 && page > totalPages) setPage(totalPages);
  // One index past the last item on screen — the current page plus anything
  // "Show more" has appended.
  const shownEnd = Math.min(pageEnd, count);
  const hasMore = shownEnd < count;
  const pagedOutfits = useMemo(
    () => filteredOutfits.slice(pageStart, pageEnd),
    [filteredOutfits, pageStart, pageEnd]
  );

  // ── The filters in the address (G2-91) ─────────────────────────────────────
  // Every change rewrites the address in place, without a new history entry,
  // so a reload or a link sent to a friend opens the same list (query.ts names
  // the parameters). The search goes in once typing settles. A colour or a
  // category the lists don't know yet holds the address as it is: written
  // before it resolves, it would drop out.
  //
  // The page number goes in too (G2-171), but a picked page is a new history
  // entry (`goToPage`): Back returns to the page before. A filter starts again
  // from page 1, so the number drops out of the address it rewrites.
  const addressFor = useCallback((p: number) => {
    const qs = paramsFromFilters({
      view, search: searchSettled, subcategories: selectedSubcategories, brands: selectedBrands,
      colorGroupIds: selectedColorGroupIds, gender: selectedGender, styles: selectedStyles,
      seasons: selectedSeasons, aiOnly, maxPrice, sort, page: p,
    }, colorGroups, categoryGroups).toString();
    return qs ? `/browse?${qs}` : "/browse";
  }, [view, searchSettled, selectedSubcategories, selectedBrands, selectedColorGroupIds, selectedGender, selectedStyles, selectedSeasons, aiOnly, maxPrice, sort, colorGroups, categoryGroups]);
  const address = useMemo(() => addressFor(page), [addressFor, page]);
  const resolving = pendingColorNames.length > 0 || pendingCategoryGroups.length > 0;
  // Back here after signing in, with the filters as they are.
  const signInHref = `/login?redirect_url=${encodeURIComponent(address)}`;
  // Only a word and nothing found: the way out is another word, not "Clear all filters".
  const searchOnly = searchQuery.trim() !== "" && activeFiltersCount === 0;
  useEffect(() => {
    if (resolving) return;
    const target = withExtras(address);
    if (location.pathname + location.search === target) return;
    // Next's own state is kept, and the visit's stamp with it (return-view.ts).
    window.history.replaceState(window.history.state, "", target);
  }, [address, resolving]);

  // A page number, the arrows: a new history entry, so Back is the page before.
  const goToPage = (p: number) => {
    setExtraPages(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (p === page) return;
    setPage(p);
    if (resolving) return;
    // Next copies its own state into the entry; the visit's stamp goes along.
    const visitStamp = entryVisit();
    window.history.pushState(visitStamp ? { gooBrowse: visitStamp } : null, "", withExtras(addressFor(p)));
  };

  // Back and Forward between the catalogue's own entries. Same filters: just
  // the page. Other filters (one was changed after a page was picked): the
  // catalogue starts again from that address.
  const filtersAddress = addressFor(1);
  const popRef = useRef({ filtersAddress, colorGroups, categoryGroups, onReopen });
  useEffect(() => {
    popRef.current = { filtersAddress, colorGroups, categoryGroups, onReopen };
  });
  useEffect(() => {
    const onPop = () => {
      if (location.pathname !== "/browse") return;
      const cur = popRef.current;
      const f = filtersFromParams(new URLSearchParams(location.search), cur.colorGroups, cur.categoryGroups);
      const qs = paramsFromFilters({ ...f, page: 1 }, cur.colorGroups, cur.categoryGroups).toString();
      if ((qs ? `/browse?${qs}` : "/browse") !== cur.filtersAddress) {
        cur.onReopen();
        return;
      }
      setPage(f.page);
      setExtraPages(0);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // ── Where the catalogue is, for Back from a piece (return-view.ts) ──────────
  // This history entry's visit: the one it is stamped with, or a new one.
  const visit = useRef<string | null>(null);
  const here = useRef<SavedView | null>(null);
  useEffect(() => {
    here.current = {
      url: location.pathname + location.search,
      view, search: searchQuery, sort,
      brands: selectedBrands, subcategories: selectedSubcategories, seasons: selectedSeasons,
      gender: selectedGender, maxPrice, colorGroupIds: selectedColorGroupIds, aiOnly,
      styles: selectedStyles, likedOnly, page, extraPages,
      scrollY: here.current?.scrollY ?? window.scrollY,
    };
    // Again after the address changes: a router refresh drops the stamp.
    if (visit.current) stampEntry(visit.current, here.current.url);
  }, [view, searchQuery, sort, selectedBrands, selectedSubcategories, selectedSeasons, selectedGender, maxPrice, selectedColorGroupIds, aiOnly, selectedStyles, likedOnly, page, extraPages, address]);
  // Saved on the way out: when the page that replaces it mounts, or when the
  // tab leaves the site. A layout effect, so it is saved before the next page
  // scrolls the window to its own top.
  useLayoutEffect(() => {
    if (!visit.current) visit.current = entryVisit() ?? newVisit();
    const id = visit.current;
    stampEntry(id, location.pathname + location.search);
    const onScroll = () => {
      if (!here.current) return;
      here.current.scrollY = window.scrollY;
      // A router refresh replaces the entry's state without the stamp.
      stampEntry(id, here.current.url);
    };
    const save = () => {
      if (here.current) saveView(id, here.current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, []);

  // Back to the saved scroll once its cards are on the page, before the first
  // paint — and held there for a second: the browser then restores its own
  // idea of the place, taken as the piece's page replaced this one and cut to
  // that page's height. A scroll of the visitor's own ends the hold.
  const pendingScroll = useRef(restore?.scrollY ?? null);
  const listReady = view === "outfits" ? !loadingOutfits : !loadingProducts && !piecesPages.stale;
  useLayoutEffect(() => {
    const saved = pendingScroll.current;
    if (saved === null || !listReady) return;
    const top: number = saved;
    const visitorInput = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    function hold() {
      if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: "instant" });
    }
    function release() {
      window.removeEventListener("scroll", hold);
      for (const type of visitorInput) window.removeEventListener(type, end);
      clearTimeout(timer);
    }
    function end() {
      pendingScroll.current = null;
      release();
    }
    const timer = setTimeout(end, 1000);
    hold();
    window.addEventListener("scroll", hold, { passive: true });
    for (const type of visitorInput) window.addEventListener(type, end, { passive: true });
    return release;
  }, [listReady]);
  // A restored grid is there at once, without the cards fading in one by one
  // (eighty of them would take five seconds); cards added later still do.
  const [instantGrid, setInstantGrid] = useState(Boolean(restore));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the cards on screen at mount skip it
    if (instantGrid && listReady) setInstantGrid(false);
  }, [instantGrid, listReady]);

  /* Browse context passed to the AI Stylist — mirrors active filter state */
  const browseContext = useMemo(() => ({
    view,
    searchQuery: searchQuery || undefined,
    categories: selectedSubcategories.length ? selectedSubcategories : undefined,
    brands: selectedBrands.length ? selectedBrands : undefined,
    seasons: view === "outfits" && selectedSeasons.length ? (selectedSeasons as string[]) : undefined,
    gender: selectedGender ?? undefined,
    styles: selectedStyles.length ? (selectedStyles as string[]) : undefined,
    priceLabel: maxPrice !== null ? `<$${maxPrice.toLocaleString()}` : undefined,
    visibleCount: count,
  }), [view, searchQuery, selectedSubcategories, selectedBrands, selectedSeasons, selectedGender, selectedStyles, maxPrice, count]);

  const filteredBrandsForSearch = BRANDS.filter(
    (b) => !brandSearch || b.toLowerCase().includes(brandSearch.toLowerCase())
  );

  /**
   * A section of the sidebar that picks any number of a short list: a heading
   * that opens it, "All", and a round tick per choice. Style (both views) and
   * Season (outfits) are built on it.
   */
  const renderChoiceFilter = <K extends string>(opts: {
    title: string;
    open: boolean;
    setOpen: (fn: (v: boolean) => boolean) => void;
    choices: readonly K[];
    selected: readonly K[];
    label: (k: K) => string;
    toggle: (k: K) => void;
    clear: () => void;
  }) => (
    <div className="border-b border-[var(--border)] px-5 py-4">
      <button
        onClick={() => opts.setOpen(v => !v)}
        aria-expanded={opts.open}
        className="w-full flex items-center justify-between group"
      >
        <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
          {opts.title}{opts.selected.length > 0 && <span className="ml-2 text-[10px] font-semibold opacity-60 normal-case">— {opts.selected.length === 1 ? opts.label(opts.selected[0]) : t.selected(opts.selected.length)}</span>}
        </p>
        <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${opts.open ? "rotate-180" : ""}`}>
          <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {opts.open && (
        <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
          <button
            onClick={opts.clear}
            aria-pressed={opts.selected.length === 0}
            className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[var(--surface)] transition-colors"
          >
            <span className={`text-[14px] font-bold ${opts.selected.length === 0 ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{t.all}</span>
            {opts.selected.length === 0 && (
              <svg width="12" height="9" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            )}
          </button>
          {opts.choices.map((k) => {
            const isChk = opts.selected.includes(k);
            return (
              <button
                key={k}
                onClick={() => opts.toggle(k)}
                aria-pressed={isChk}
                className="w-full flex items-center justify-between px-4 py-3.5 border-t border-[var(--border)] transition-colors hover:bg-[var(--surface)]"
              >
                <span className={`text-[14px] font-bold ${isChk ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{opts.label(k)}</span>
                <div className="shrink-0 flex items-center justify-center border-2 transition-colors" style={{ width: 20, height: 20, borderRadius: "50%", background: isChk ? "var(--foreground)" : "transparent", borderColor: isChk ? "var(--foreground)" : "var(--border-strong)" }}>
                  {isChk && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  /** "Couldn't load these pieces" and "Try again", over or under the grid. */
  const renderPageFailed = (space: string) => (
    <div role="alert" className={`flex flex-col items-center gap-3 text-center ${space}`}>
      <p className="text-[14px] text-[var(--foreground-muted)]">{t.pageFailed}</p>
      <button
        type="button"
        onClick={piecesPages.retry}
        className="h-11 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold"
      >
        {t.tryAgain}
      </button>
    </div>
  );

  /* Gender — the same section in both views: pieces, and outfits (lib/outfit-gender). */
  const renderGenderFilter = () => (
    <div className="border-b border-[var(--border)] px-5 py-4">
      <button
        onClick={() => setGenderOpen(v => !v)}
        aria-expanded={genderOpen}
        className="w-full flex items-center justify-between group"
      >
        <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
          {t.gender}{selectedGender !== null && <span className="ml-2 text-[10px] font-semibold opacity-60 capitalize">— {L.gender(selectedGender)}</span>}
        </p>
        <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${genderOpen ? "rotate-180" : ""}`}>
          <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {genderOpen && (
        <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
          {([null, "women", "men", "unisex"] as (Gender | null)[]).map((g, i) => {
            const label = g === null ? t.all : L.gender(g);
            const isActive = selectedGender === g;
            return (
              <button key={label}
                onClick={() => { setSelectedGender(g); setGenderOpen(false); }}
                aria-pressed={isActive}
                className={`w-full flex items-center justify-between px-4 py-3.5 transition-colors hover:bg-[var(--surface)] ${i > 0 ? "border-t border-[var(--border)]" : ""}`}
              >
                <span className={`text-[14px] font-bold ${isActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{label}</span>
                {isActive && (
                  <svg width="12" height="9" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  /* Style — the same section in both views */
  const renderStyleFilter = () => renderChoiceFilter({
    title: t.style,
    open: styleOpen,
    setOpen: setStyleOpen,
    choices: STYLE_KEYWORD_LIST,
    selected: selectedStyles,
    label: L.style,
    toggle: toggleStyle,
    clear: () => setSelectedStyles([]),
  });

  /* Sidebar filter content — matches builder style exactly */
  const renderFilters = () => (
    <div>
      {/* SORT — first, so "Filter & sort" holds both in one panel */}
      <div className="border-b border-[var(--border)] px-5 py-4">
        <button
          onClick={() => setSortOpen(v => !v)}
          aria-expanded={sortOpen}
          className="w-full flex items-center justify-between group"
        >
          <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity">
            {t.sortBy}{sort !== "featured" && <span className="ml-2 text-[10px] font-semibold opacity-60 normal-case tracking-normal">— {t.sort[sort]}</span>}
          </p>
          <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${sortOpen ? "rotate-180" : ""}`}>
            <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {sortOpen && (
          <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
            {SORT_CHOICES.map((o, i) => {
              const isActive = sort === o;
              return (
                <button key={o}
                  onClick={() => setSort(o)}
                  aria-pressed={isActive}
                  className={`w-full flex items-center justify-between px-4 py-3 transition-colors hover:bg-[var(--surface)] ${i > 0 ? "border-t border-[var(--border)]" : ""}`}
                >
                  <span className={`text-[14px] font-semibold ${isActive ? "text-[var(--foreground)]" : "text-[var(--foreground-muted)]"}`}>{t.sort[o]}</span>
                  {isActive && (
                    <svg width="12" height="9" viewBox="0 0 10 8" fill="none" aria-hidden="true"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* MY LIKED ITEMS */}
      <div className="border-b border-[var(--border)] px-5 py-4">
        <button
          onClick={() => setLikedOnly((v) => !v)}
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
        {guestLikes && (
          <Link href={signInHref} className="mt-2 inline-block text-[12px] text-[var(--foreground)] link-underline">
            {t.signInLikes}
          </Link>
        )}
      </div>

      {view === "outfits" ? (
        <>
          {/* AI ONLY — a switch: on shows only the looks the AI put together */}
          <div className="border-b border-[var(--border)] px-5 py-4">
            <button
              role="switch"
              aria-checked={aiOnly}
              onClick={() => setAiOnly((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-left group"
            >
              <span>
                <span className="block text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.curatedByAi}</span>
                <span className="block mt-1 text-[11px] text-[var(--foreground-muted)]">{t.aiOutfitsOnly}</span>
              </span>
              <span aria-hidden="true" className={`relative shrink-0 w-11 h-[26px] rounded-full transition-colors duration-200 ${aiOnly ? "bg-[var(--foreground)]" : "bg-[var(--border-strong)]"}`}>
                <span className={`absolute top-[3px] left-[3px] w-5 h-5 rounded-full bg-[var(--background)] transition-transform duration-200 ${aiOnly ? "translate-x-[18px]" : ""}`} />
              </span>
            </button>
          </div>
          {renderStyleFilter()}
          {renderChoiceFilter({
            title: t.season,
            open: seasonOpen,
            setOpen: setSeasonOpen,
            choices: SEASON_LIST,
            selected: selectedSeasons,
            label: L.season,
            toggle: toggleSeason,
            clear: () => setSelectedSeasons([]),
          })}
          {renderGenderFilter()}
        </>
      ) : (
        <>
          {/* CATEGORY */}
          <div className="border-b border-[var(--border)] px-5 py-4">
            <button
              onClick={() => setCategoryOpen(v => !v)}
              aria-expanded={categoryOpen}
              className="w-full flex items-center justify-between mb-0 group"
            >
              <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.category}</p>
              <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${categoryOpen ? "rotate-180" : ""}`}>
                <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {categoryOpen && (
            <div className="mt-3 border border-[var(--border)] rounded-xl overflow-hidden">
              {/* All */}
              <button
                onClick={() => setSelectedSubcategories([])}
                aria-pressed={selectedSubcategories.length === 0}
                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-[var(--surface)] transition-colors"
              >
                <span className={`text-[14px] font-bold ${selectedSubcategories.length === 0 ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{t.all}</span>
                {selectedSubcategories.length === 0 && (
                  <svg width="12" height="9" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                )}
              </button>
              {browseCategoryGroups.map(group => {
                const grpOpen = expandedCategoryGroups.has(group.id);
                const whole = isWholeGroup(group);
                const grpActive = group.items.some(i => selectedSubcategories.includes(i.label));
                return (
                  <div key={group.id} className="border-t border-[var(--border)]">
                    {/* Group: the row picks the whole category and opens it; the arrow only opens it */}
                    <div className="flex items-center hover:bg-[var(--surface)] transition-colors">
                      <button
                        onClick={() => pickGroup(group)}
                        aria-pressed={whole}
                        className="flex-1 min-w-0 flex items-center gap-3 pl-4 pr-2 py-3.5"
                      >
                        <span className={`shrink-0 text-base ${grpActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{group.icon}</span>
                        <span className={`flex-1 text-left text-[14px] font-bold ${grpActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-50"}`}>{L.category(group.label)}</span>
                        <span className="shrink-0 flex items-center justify-center border-2 transition-colors" style={{ width: 20, height: 20, borderRadius: "50%", background: whole ? "var(--foreground)" : "transparent", borderColor: whole ? "var(--foreground)" : "var(--border-strong)" }}>
                          {whole && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                        </span>
                      </button>
                      <button
                        onClick={() => setExpandedCategoryGroups(prev => {
                          const next = new Set(prev);
                          if (next.has(group.id)) next.delete(group.id); else next.add(group.id);
                          return next;
                        })}
                        aria-expanded={grpOpen}
                        aria-label={t.groupTypes(grpOpen, L.category(group.label))}
                        className="shrink-0 w-10 self-stretch flex items-center justify-center text-[var(--foreground)] opacity-50 hover:opacity-100 transition-opacity"
                      >
                        <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`transition-transform duration-200 ${grpOpen ? "rotate-180" : ""}`}>
                          <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                    {grpOpen && group.items.map(item => {
                      // Under a whole category the single ones stay unticked: picking one narrows to it.
                      const isChk = !whole && selectedSubcategories.includes(item.label);
                      return (
                        <button
                          key={item.label}
                          onClick={() => pickSubcategory(group, item.label)}
                          aria-pressed={isChk}
                          className={`w-full flex items-center justify-between pl-6 pr-4 py-2.5 hover:bg-[var(--surface)] transition-colors ${isChk ? "bg-[var(--surface)]" : ""}`}
                        >
                          <span className={`text-[14px] font-semibold transition-opacity ${isChk ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-60"}`}>{L.category(item.label)}</span>
                          <div className="shrink-0 flex items-center justify-center border-2 transition-colors" style={{ width: 20, height: 20, borderRadius: "50%", background: isChk ? "var(--foreground)" : "transparent", borderColor: isChk ? "var(--foreground)" : "var(--border-strong)" }}>
                            {isChk && <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            )}
          </div>
          {renderStyleFilter()}
          {renderGenderFilter()}
          {/* COLORS */}
          <div className="border-b border-[var(--border)] px-5 py-4">
            <button
              onClick={() => setColorsOpen(v => !v)}
              aria-expanded={colorsOpen}
              className="w-full flex items-center justify-between group"
            >
              <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.colors}</p>
              <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${colorsOpen ? "rotate-180" : ""}`}>
                <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {colorsOpen && (<>
            <div className="flex flex-wrap gap-2.5 mt-3">
              {(showAllColors ? colorGroups : colorGroups.slice(0, 6)).map((cg) => {
                const isActive = selectedColorGroupIds.includes(cg.id);
                return (
                  <button
                    key={cg.id}
                    title={L.color(cg.name)}
                    aria-label={L.color(cg.name)}
                    aria-pressed={isActive}
                    onClick={() => toggleColorGroup(cg.id)}
                    className={`w-9 h-9 rounded-full cursor-pointer transition-[transform,opacity] ${isActive ? "scale-110" : "opacity-70 hover:opacity-100 hover:scale-105"}`}
                    style={{
                      background: cg.hexCode === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : cg.hexCode,
                      boxShadow: isActive
                        ? "0 0 0 2px var(--background), 0 0 0 3.5px var(--foreground)"
                        : "inset 0 0 0 1px rgba(0,0,0,0.18), 0 0 0 1px rgba(255,255,255,0.06)",
                    }}
                  />
                );
              })}
            </div>
            {colorGroups.length > 6 && (
              <button
                onClick={() => setShowAllColors((v) => !v)}
                className="mt-2 text-[12px] font-semibold text-[var(--foreground)] opacity-50 hover:opacity-100 transition-opacity underline underline-offset-2"
              >
                {showAllColors ? t.showLess : t.showMore(colorGroups.length - 6)}
              </button>
            )}
            </>)}
          </div>
          {/* DESIGNER / BRANDS */}
          <div className="border-b border-[var(--border)] px-5 py-4">
            <button
              onClick={() => setBrandsOpen(v => !v)}
              aria-expanded={brandsOpen}
              className="w-full flex items-center justify-between group"
            >
              <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>{t.designer}</p>
              <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${brandsOpen ? "rotate-180" : ""}`}>
                <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {brandsOpen && (<>
            <div className="relative mb-3 mt-3">
              <input
                type="text"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder={t.searchBrands}
                aria-label={t.searchBrands}
                className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 py-2.5 text-base md:text-[13px] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] outline-none focus:border-[var(--border-strong)] transition-colors"
              />
              {brandSearch && (
                <button
                  onClick={() => setBrandSearch("")}
                  aria-label={t.clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--foreground-subtle)] hover:text-[var(--foreground)]"
                >
                  <svg width="8" height="8" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M1 1L9 9M9 1L1 9" />
                  </svg>
                </button>
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              {filteredBrandsForSearch.slice(0, showAllBrands ? undefined : 8).map((brand) => {
                const isActive = selectedBrands.includes(brand);
                return (
                  <button
                    key={brand}
                    onClick={() => toggleBrand(brand)}
                    aria-pressed={isActive}
                    className="w-full flex items-center justify-between px-1 py-2.5 hover:bg-[var(--surface)] rounded-lg transition-colors"
                  >
                    <span translate="no" className={`text-[13px] truncate text-left font-semibold ${isActive ? "text-[var(--foreground)]" : "text-[var(--foreground)] opacity-55"}`}>
                      {brand}
                    </span>
                    <div className="shrink-0 flex items-center justify-center border transition-colors ml-2" style={{ width: 18, height: 18, borderRadius: "50%", background: isActive ? "var(--foreground)" : "transparent", borderColor: isActive ? "var(--foreground)" : "var(--border-strong)" }}>
                      {isActive && <svg width="9" height="7" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                    </div>
                  </button>
                );
              })}
              {filteredBrandsForSearch.length === 0 && (
                <p className="px-1 py-2 text-[13px] text-[var(--foreground)] opacity-40">{t.noBrands}</p>
              )}
            </div>
            {filteredBrandsForSearch.length > 8 && (
              <button
                onClick={() => setShowAllBrands((v) => !v)}
                className="mt-2 text-[12px] font-semibold text-[var(--foreground)] opacity-50 hover:opacity-100 transition-opacity underline underline-offset-2"
              >
                {showAllBrands ? t.showLess : t.showMore(filteredBrandsForSearch.length - 8)}
              </button>
            )}
            </>)}
          </div>
        </>
      )}
      {/* PRICE */}
      <div className="border-b border-[var(--border)] px-5 py-4">
        <button
          onClick={() => setPriceOpen(v => !v)}
          aria-expanded={priceOpen}
          className="w-full flex items-center justify-between group"
        >
          <p className="text-[13px] tracking-[0.15em] uppercase font-black text-[var(--foreground)] group-hover:opacity-80 transition-opacity" style={{ textShadow: "0 0 14px rgba(255,255,255,0.4)" }}>
            {t.price}{maxPrice !== null && maxPrice < 2000 && <span className="ml-2 text-[10px] font-semibold opacity-60">{`— < $${formatCount(maxPrice, locale)}`}</span>}
          </p>
          <svg width="11" height="11" viewBox="0 0 9 9" fill="none" className={`text-[var(--foreground)] transition-transform duration-200 ${priceOpen ? "rotate-180" : ""}`}>
            <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {priceOpen && (
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-[var(--foreground)] opacity-40">$0</span>
              <span className="text-[13px] font-bold text-[var(--foreground)]">
                {maxPrice !== null && maxPrice < 2000 ? `$${formatCount(maxPrice, locale)}` : `$${formatCount(2000, locale)}+`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2000}
              step={50}
              value={maxPrice ?? 2000}
              onChange={(e) => {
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
                { label: "<$200", max: 200 },
                { label: "<$500", max: 500 },
                { label: "<$1k", max: 1000 },
                { label: "<$2k", max: 2000 },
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
      {/* CLEAR FILTERS */}
      {activeFiltersCount > 0 && (
        <div className="px-5 py-4">
          <button
            onClick={clearAll}
            className="w-full py-2 rounded-lg border border-[var(--border-strong)] text-[10px] tracking-[0.12em] uppercase font-bold text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--foreground)] transition-colors"
          >
            {t.clearFilters}
          </button>
        </div>
      )}
    </div>
  );

  /* Phone: sort and every filter in one sheet from the bottom (docs/wiki/design-system.md §12.7,
     mockup v1 «Б · Фильтры и сортировка»). Same state as the desktop drawer. */
  const closeSheet = () => setFiltersOpen(false);
  const renderSheet = () => (
    <div className="md:hidden">
      <div aria-hidden="true" className={sheetOv.cls("ov-scrim fixed inset-0 z-50 bg-black/60 backdrop-blur-sm")} onClick={closeSheet} />
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="browse-sheet-title"
        onTransitionEnd={sheetOv.onTransitionEnd}
        className={sheetOv.cls("ov-rise fixed inset-x-0 bottom-0 z-50 max-h-[calc(100%-56px)] rounded-t-3xl bg-[var(--surface)] flex flex-col pb-[calc(env(safe-area-inset-bottom)+16px)]")}
      >
        <div aria-hidden="true" className="mx-auto mt-2 w-9 h-1 shrink-0 rounded-full bg-[var(--border-strong)]" />
        <div className="flex items-center pl-5 pr-2 shrink-0">
          <h2 id="browse-sheet-title" className="flex-1 text-[18px] font-semibold text-[var(--foreground)]">{t.sortFilter}</h2>
          <button
            ref={sheetCloseRef}
            onClick={closeSheet}
            aria-label={t.close}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground-muted)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-4 space-y-[22px]">
          <SheetSection title={t.sortBy}>
            <div className="flex flex-wrap gap-2">
              {SORT_CHOICES.map((o) => (
                <SheetChip key={o} on={sort === o} onClick={() => setSort(o)}>{t.sort[o]}</SheetChip>
              ))}
            </div>
          </SheetSection>

          {view === "pieces" ? (
            <>
              <SheetSection title={t.category}>
                <div className="flex flex-wrap gap-2">
                  <SheetChip on={selectedSubcategories.length === 0} onClick={() => { setSelectedSubcategories([]); setExpandedCategoryGroups(new Set()); }}>{t.all}</SheetChip>
                  {browseCategoryGroups.map((group) => {
                    const whole = isWholeGroup(group);
                    const picked = whole ? 0 : group.items.filter((i) => selectedSubcategories.includes(i.label)).length;
                    return (
                      <SheetChip key={group.id} on={whole || picked > 0} onClick={() => pickGroup(group)}>
                        {L.category(group.label)}{picked > 0 && <span className="ml-1 opacity-60">{picked}</span>}
                      </SheetChip>
                    );
                  })}
                </div>
                {/* The picked category's types, right under it: one narrows the category to it. */}
                {browseCategoryGroups.filter((g) => expandedCategoryGroups.has(g.id)).map((group) => {
                  const whole = isWholeGroup(group);
                  return (
                    <div key={group.id} className="mt-3.5">
                      <p className="mb-2 text-[12px] text-[var(--foreground-muted)]">{L.category(group.label)}</p>
                      <div className="flex flex-wrap gap-2">
                        {group.items.map((item) => (
                          <SheetChip key={item.label} on={!whole && selectedSubcategories.includes(item.label)} onClick={() => pickSubcategory(group, item.label)}>
                            {L.category(item.label)}
                          </SheetChip>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </SheetSection>

              <SheetSection title={t.colour}>
                <div className="flex flex-wrap -mx-1.5">
                  {colorGroups.map((cg) => {
                    const on = selectedColorGroupIds.includes(cg.id);
                    return (
                      <button
                        key={cg.id}
                        onClick={() => toggleColorGroup(cg.id)}
                        aria-label={L.color(cg.name)}
                        aria-pressed={on}
                        className="w-11 h-11 flex items-center justify-center"
                      >
                        <span
                          className="w-[30px] h-[30px] rounded-full"
                          style={{
                            background: cg.hexCode === "#multicolor" ? "conic-gradient(red,orange,yellow,green,blue,violet,red)" : cg.hexCode,
                            boxShadow: on
                              ? "0 0 0 2px var(--surface), 0 0 0 3.5px var(--foreground)"
                              : "0 0 0 1px var(--border)",
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </SheetSection>

            </>
          ) : (
            <>
              <SheetToggle label={t.aiOutfitsOnly} on={aiOnly} onChange={() => setAiOnly((v) => !v)} />
            </>
          )}

          <SheetSection title={t.gender}>
            <div className="flex flex-wrap gap-2">
              {([null, "women", "men", "unisex"] as (Gender | null)[]).map((g) => (
                <SheetChip key={g ?? "all"} on={selectedGender === g} onClick={() => setSelectedGender(g)}>
                  {g === null ? t.all : L.gender(g)}
                </SheetChip>
              ))}
            </div>
          </SheetSection>

          <SheetSection title={t.style}>
            <div className="flex flex-wrap gap-2">
              <SheetChip on={selectedStyles.length === 0} onClick={() => setSelectedStyles([])}>{t.all}</SheetChip>
              {STYLE_KEYWORD_LIST.map((st) => (
                <SheetChip key={st} on={selectedStyles.includes(st)} onClick={() => toggleStyle(st)}>{L.style(st)}</SheetChip>
              ))}
            </div>
          </SheetSection>

          {view === "outfits" && (
            <SheetSection title={t.season}>
              <div className="flex flex-wrap gap-2">
                <SheetChip on={selectedSeasons.length === 0} onClick={() => setSelectedSeasons([])}>{t.all}</SheetChip>
                {SEASON_LIST.map((season) => (
                  <SheetChip key={season} on={selectedSeasons.includes(season)} onClick={() => toggleSeason(season)}>{L.season(season)}</SheetChip>
                ))}
              </div>
            </SheetSection>
          )}

          <SheetSection title={t.price}>
            <div className="flex flex-wrap gap-2">
              {PRICE_CHOICES.map(({ max, amount }) => (
                <SheetChip key={max ?? "any"} on={maxPrice === max} onClick={() => setMaxPrice(maxPrice === max ? null : max)}>{amount ? t.under(amount) : t.anyPrice}</SheetChip>
              ))}
            </div>
            <label className="mt-4 block">
              <span className="flex items-center justify-between text-[13px] text-[var(--foreground-muted)]">
                {t.upTo}
                <span className="text-[15px] font-medium text-[var(--foreground)]">
                  {maxPrice !== null && maxPrice < 2000 ? `$${formatCount(maxPrice, locale)}` : `$${formatCount(2000, locale)}+`}
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={2000}
                step={50}
                value={maxPrice ?? 2000}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMaxPrice(val >= 2000 ? null : val === 0 ? 1 : val);
                }}
                aria-label={t.maxPrice}
                className="mt-2 w-full h-11 cursor-pointer"
                style={{ accentColor: "var(--foreground)" }}
              />
            </label>
          </SheetSection>

          {view === "pieces" && (
            <SheetSection title={t.designer}>
              <input
                type="search"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder={t.searchDesigners}
                aria-label={t.searchDesigners}
                className="w-full h-12 px-3.5 rounded-2xl bg-[var(--fg-overlay-08)] text-base text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] outline-none! focus-visible:shadow-[inset_0_0_0_1px_var(--foreground)] [&::-webkit-search-cancel-button]:hidden"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {filteredBrandsForSearch.slice(0, showAllBrands ? undefined : 12).map((brand) => (
                  <SheetChip key={brand} on={selectedBrands.includes(brand)} onClick={() => toggleBrand(brand)}><span translate="no">{brand}</span></SheetChip>
                ))}
              </div>
              {filteredBrandsForSearch.length === 0 && (
                <p className="mt-1 text-[13px] text-[var(--foreground-muted)]">{t.noDesigners}</p>
              )}
              {filteredBrandsForSearch.length > 12 && (
                <button
                  onClick={() => setShowAllBrands((v) => !v)}
                  className="mt-1 h-11 -ml-3 px-3 text-[15px] text-[var(--foreground-muted)]"
                >
                  {showAllBrands ? t.showFewer : t.showMore(filteredBrandsForSearch.length - 12)}
                </button>
              )}
            </SheetSection>
          )}

          <div>
            <SheetToggle label={t.onlyMyLikes} on={likedOnly} onChange={() => setLikedOnly((v) => !v)} />
            {guestLikes && (
              <Link href={signInHref} className="mt-1 h-11 px-3.5 flex items-center text-[14px] text-[var(--foreground)] underline underline-offset-4">
                {t.signInLikes}
              </Link>
            )}
          </div>
        </div>

        <div className="shrink-0 px-5 pt-3 flex items-center gap-2.5">
          <button
            onClick={() => { clearAll(); setSort("featured"); }}
            disabled={activeFiltersCount === 0 && sort === "featured"}
            className="h-12 px-5 rounded-full bg-[var(--fg-overlay-08)] text-[15px] font-medium text-[var(--foreground)] disabled:opacity-40"
          >
            {t.clear}
          </button>
          <button
            onClick={closeSheet}
            className="flex-1 h-12 px-6 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold"
          >
            {t.showCount(count, view)}
          </button>
        </div>
      </section>
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-[1440px] mx-auto">
        {/* ── Page header (G2-20, variant A): the big title at every width, the
            catalogue in one line under it. ── */}
        <div className="px-4 md:px-12 pt-4 md:pt-14 pb-1 md:pb-2">
          <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] md:text-7xl md:leading-none md:font-black md:uppercase md:tracking-[-0.022em] text-[var(--foreground)]">
            {t.title}
          </h1>
          <p className="mt-1.5 md:mt-3 text-[14px] md:text-[15px] text-[var(--foreground-muted)] max-w-md leading-relaxed">
            {t.intro}
          </p>
        </div>

        {/* ── FILTER SIDEBAR OVERLAY ── */}
        <AnimatePresence>
          {filtersOpen && wide && (
            <m.div
              key="filter-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="hidden md:block fixed inset-0 z-40 bg-black/20"
              onClick={() => setFiltersOpen(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {filtersOpen && wide && (
            <m.div
              key="filter-sidebar"
              ref={sidebarRef}
              role="dialog"
              aria-modal="true"
              aria-label={t.filterSort}
              initial={{ x: -280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -280, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 38, mass: 0.8 }}
              className="fixed left-0 top-0 bottom-0 z-50 w-[280px] bg-[var(--background)] border-r border-[var(--border)] hidden md:flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] shrink-0">
                <p className="text-[15px] tracking-[0.14em] uppercase font-black text-[var(--foreground)]">{t.filterSort}</p>
                <m.button
                  onClick={() => setFiltersOpen(false)}
                  aria-label={t.closeFilters}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="p-1.5 -mr-1.5 rounded-full bg-[var(--surface)] flex items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors"
                >
                  <svg width="12" height="12" viewBox="0 0 13 13" fill="none">
                    <path d="M1 1L12 12M12 1L1 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </m.button>
              </div>
              {/* Scrollable content */}
              <div className="flex-1 overflow-y-auto">
                {renderFilters()}
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {sheetOv.rendered && renderSheet()}

        {/* Main content */}
        <div>
          <div className="px-3 md:px-8 lg:px-10">
            {/* The bar over the grid (G2-20): sticks under the site header while
                the grid scrolls. Phones: one row — pieces/outfits, card size,
                search, filter & sort; search swaps the row for a field. */}
            <div
              className="sticky z-30 -mx-3 px-3 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10 bg-[var(--background)]"
              style={{ top: stickyTop }}
            >
            <div className="md:hidden py-2">
              {!searchOpen ? (
                <div className="flex items-center gap-2">
                  {/* Each half is a full 44px target; the frame is an inset shadow and the
                      active pill sits 3px inside, so no edge of the control is dead. */}
                  <div role="group" aria-label={t.show} className="flex-1 min-w-0 h-11 grid grid-cols-2 rounded-full bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--border)]">
                    {(["pieces", "outfits"] as View[]).map((v) => (
                      <button
                        key={v}
                        onClick={() => switchView(v)}
                        aria-pressed={view === v}
                        className={`relative h-11 rounded-full text-[14px] capitalize transition-colors duration-200 ${
                          view === v ? "text-[var(--background)] font-semibold" : "text-[var(--foreground-muted)] font-medium"
                        }`}
                      >
                        {view === v && <span aria-hidden="true" className="absolute inset-[3px] rounded-full bg-[var(--foreground)]" />}
                        <span className="relative">{t.views[v]}</span>
                      </button>
                    ))}
                  </div>
                  <CardSizeToggle size={cardSize} onChange={setCardSize} />
                  <button
                    onClick={() => { setSearchOpen(true); setTimeout(() => mobileSearchRef.current?.focus(), 50); }}
                    aria-label={t.search}
                    className="shrink-0 w-11 h-11 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] flex items-center justify-center"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="6.5" />
                      <path d="M16 16l4 4" />
                    </svg>
                  </button>
                  <button
                    data-filters-button
                    onClick={() => { setStylistOpen(false); setFiltersOpen(true); }}
                    aria-label={t.filterSortOn(activeFiltersCount)}
                    className="relative shrink-0 w-11 h-11 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] flex items-center justify-center"
                  >
                    <FilterIcon />
                    {activeFiltersCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[10px] font-bold leading-4 text-center">
                        {activeFiltersCount}
                      </span>
                    )}
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1 -mr-2">
                    <label className="flex-1 min-w-0 h-11 flex items-center gap-2 pl-3.5 rounded-full border border-[var(--border-strong)] focus-within:border-[var(--foreground)] bg-[var(--surface)] text-[var(--foreground-muted)] transition-colors">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="shrink-0">
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="M16 16l4 4" />
                      </svg>
                      {/* The capsule shows focus; `!` because the global :focus-visible
                          ring is unlayered and beats a plain utility. */}
                      <input
                        ref={mobileSearchRef}
                        type="search"
                        enterKeyHint="search"
                        aria-label={t.searchView(view)}
                        placeholder={t.searchView(view)}
                        value={searchQuery}
                        maxLength={LONGEST_SEARCH}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="flex-1 min-w-0 bg-transparent outline-none! text-base text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] [&::-webkit-search-cancel-button]:hidden"
                      />
                      {searchQuery && (
                        <button
                          onClick={() => { setSearchQuery(""); mobileSearchRef.current?.focus(); }}
                          aria-label={t.clearSearch}
                          className="shrink-0 w-11 h-11 -my-px rounded-full flex items-center justify-center"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                            <path d="M7 7l10 10M17 7L7 17" />
                          </svg>
                        </button>
                      )}
                    </label>
                    <button
                      onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                      className="shrink-0 h-11 px-3 text-[15px] text-[var(--foreground)]"
                    >
                      {t.cancel}
                    </button>
                  </div>
                  {searchQuery.trim() && (
                    <p className="pt-3.5 px-1 text-[13px] text-[var(--foreground-muted)]" aria-live="polite">
                      {t.count(count, view)}{t.forQuery(searchQuery.trim())}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Desktop: pieces/outfits and the count on the left; search, card
                size and «Filter & sort» on the right. */}
            <div className="hidden md:flex items-center gap-4 py-3 border-b border-[var(--border)]">
              <div role="group" aria-label={t.show} className="shrink-0 w-[232px] h-11 relative grid grid-cols-2 rounded-full bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--border)]">
                <m.span
                  aria-hidden="true"
                  className="absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-[var(--foreground)]"
                  animate={{ x: view === "pieces" ? "0%" : "100%" }}
                  transition={{ type: "spring", stiffness: 500, damping: 42, mass: 0.8 }}
                />
                {(["pieces", "outfits"] as View[]).map((v) => (
                  <button
                    key={v}
                    onClick={() => switchView(v)}
                    aria-pressed={view === v}
                    className={`relative z-10 h-11 rounded-full text-[14px] capitalize transition-colors duration-200 ${
                      view === v ? "text-[var(--background)] font-semibold" : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] font-medium"
                    }`}
                  >
                    {t.views[v]}
                  </button>
                ))}
              </div>

              <p className="min-w-0 truncate text-[14px] text-[var(--foreground-muted)]" aria-live="polite">
                {t.count(count, view)}
                {searchQuery.trim() && t.forQuery(searchQuery.trim())}
              </p>

              <div className="ml-auto flex items-center gap-2 shrink-0">
                <AnimatePresence mode="wait" initial={false}>
                  {!searchOpen ? (
                    <m.button
                      key="search-btn"
                      onClick={() => { setSearchOpen(true); setTimeout(() => searchInputRef.current?.focus(), 50); }}
                      aria-label={t.search}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.15, ease: [0.25, 0.46, 0.45, 0.94] }}
                      className="w-11 h-11 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--border-strong)] flex items-center justify-center transition-colors duration-200"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="M16 16l4 4" />
                      </svg>
                    </m.button>
                  ) : (
                    <m.label
                      key="search-input"
                      initial={{ opacity: 0, width: 120 }}
                      animate={{ opacity: 1, width: 260 }}
                      exit={{ opacity: 0, width: 120 }}
                      transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                      className="h-11 flex items-center gap-2 pl-3.5 pr-1 rounded-full border border-[var(--foreground)] bg-[var(--surface)] overflow-hidden text-[var(--foreground-muted)]"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" className="shrink-0">
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="M16 16l4 4" />
                      </svg>
                      <input
                        ref={searchInputRef}
                        type="search"
                        aria-label={t.searchView(view)}
                        placeholder={t.searchView(view)}
                        value={searchQuery}
                        maxLength={LONGEST_SEARCH}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Escape") { setSearchOpen(false); setSearchQuery(""); } }}
                        className="flex-1 min-w-0 bg-transparent outline-none! text-[14px] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] [&::-webkit-search-cancel-button]:hidden"
                      />
                      <button
                        onClick={() => { setSearchOpen(false); setSearchQuery(""); }}
                        aria-label={t.closeSearch}
                        className="shrink-0 w-9 h-9 rounded-full hover:bg-[var(--fg-overlay-05)] text-[var(--foreground)] flex items-center justify-center transition-colors"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                          <path d="M7 7l10 10M17 7L7 17" />
                        </svg>
                      </button>
                    </m.label>
                  )}
                </AnimatePresence>

                <CardSizeToggle size={cardSize} onChange={setCardSize} />

                <button
                  data-filters-button
                  onClick={() => { setStylistOpen(false); setFiltersOpen(v => !v); }}
                  aria-expanded={filtersOpen}
                  className={`h-11 px-4 flex items-center gap-2 rounded-[10px] border text-[14px] font-medium transition-colors duration-200 ${
                    filtersOpen
                      ? "border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <FilterIcon />
                  {t.filterSort}
                  {activeFiltersCount > 0 && (
                    <span className={`min-w-5 h-5 px-1 rounded-full text-[11px] font-semibold leading-5 text-center ${filtersOpen ? "bg-[var(--background)] text-[var(--foreground)]" : "bg-[var(--foreground)] text-[var(--background)]"}`}>
                      {activeFiltersCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
            </div>

            {/* Phones: the count under the bar; a search shows it in its own line. */}
            {!searchQuery.trim() && (
              <p className="md:hidden px-1 pb-1 text-[13px] text-[var(--foreground-muted)]">
                {t.count(count, view)}
              </p>
            )}

            {/* Active filter chips */}
            {activeFiltersCount > 0 && (
              <div className="flex items-center gap-1.5 md:gap-2 flex-wrap pt-3 md:pt-4">
                <AnimatePresence>
                {selectedBrands.map((brand) => (
                  <m.div
                    key={brand}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip
                      name
                      label={brand}
                      onRemove={() => toggleBrand(brand)}
                    />
                  </m.div>
                ))}
                {pickedCategories.groups.map((group) => (
                  <m.div
                    key={`cat-${group.id}`}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip label={L.category(group.label)} onRemove={() => removeGroup(group)} />
                  </m.div>
                ))}
                {pickedCategories.singles.map((sub) => (
                  <m.div
                    key={sub}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip
                      label={L.category(sub)}
                      onRemove={() => toggleSubcategory(sub)}
                    />
                  </m.div>
                ))}
                {selectedSeasons.map((season) => (
                  <m.div
                    key={`season-${season}`}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip
                      label={L.season(season)}
                      onRemove={() => toggleSeason(season)}
                    />
                  </m.div>
                ))}
                {selectedGender && (
                  <m.div
                    key="gender"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip
                      label={L.gender(selectedGender)}
                      onRemove={() => setSelectedGender(null)}
                    />
                  </m.div>
                )}
                {maxPrice !== null && (
                  <m.div
                    key="price"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip
                      label={maxPrice < 2000 ? `<$${formatCount(maxPrice, locale)}` : "<$2k"}
                      onRemove={() => setMaxPrice(null)}
                    />
                  </m.div>
                )}
                {selectedColorGroupIds.map((id) => {
                  const cg = colorGroups.find((g) => g.id === id);
                  if (!cg) return null;
                  return (
                    <m.div
                      key={id}
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.15 }}
                      layout
                    >
                      <button
                        onClick={() => toggleColorGroup(id)}
                        aria-label={t.remove(L.color(cg.name))}
                        className="flex items-center gap-1.5 h-8 pl-2.5 pr-2.5 md:h-auto rounded-full bg-[var(--fg-overlay-08)] md:bg-transparent md:hover:bg-[var(--fg-overlay-05)] text-[13px] md:text-[9px] md:tracking-[0.10em] md:uppercase md:border md:border-[var(--foreground)] text-[var(--foreground)] md:px-2.5 md:py-1 transition-colors duration-200"
                      >
                        <span
                          className="w-3.5 h-3.5 md:w-2.5 md:h-2.5 shrink-0 rounded-full shadow-[0_0_0_1px_var(--border)] md:shadow-none"
                          style={
                            cg.hexCode === "#multicolor"
                              ? { background: "conic-gradient(red, orange, yellow, green, blue, violet, red)" }
                              : { backgroundColor: cg.hexCode }
                          }
                        />
                        {L.color(cg.name)}
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="md:hidden" aria-hidden="true">
                          <path d="M7 7l10 10M17 7L7 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                        <svg width="7" height="7" viewBox="0 0 7 7" fill="none" className="hidden md:block">
                          <path d="M1 1L6 6M6 1L1 6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
                        </svg>
                      </button>
                    </m.div>
                  );
                })}
                {aiOnly && (
                  <m.div
                    key="aiOnly"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip label={t.aiOnly} onRemove={() => setAiOnly(false)} />
                  </m.div>
                )}
                {selectedStyles.map((st) => (
                  <m.div
                    key={`style-${st}`}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    layout
                  >
                    <ActiveChip label={L.style(st)} onRemove={() => toggleStyle(st)} />
                  </m.div>
                ))}
                </AnimatePresence>
                {/* Everything off in one tap, the search too (G2-91). */}
                <button
                  onClick={clearAll}
                  className="h-8 px-2.5 md:h-auto md:py-1 text-[13px] md:text-[9px] md:tracking-[0.10em] md:uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] underline underline-offset-4 transition-colors duration-200"
                >
                  {t.clearAll}
                </button>
              </div>
            )}


            {/* Product / Outfit grid */}
            {/* `initial={false}`: the grid and the cards in the server's HTML are
                drawn as they are. With the entry animation they were sent at
                opacity 0 and blurred, and a slow phone showed nothing until
                framer-motion ran (12 s on Fast 3G, G2-102). */}
            <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={view}
              initial={instantGrid ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="mt-2 md:mt-6 md:pb-16"
            >
              <h2 className="sr-only">{t.gridHeading[view]}</h2>
              {/* A new sort or filter failed: the old cards stay under it, and this says so at the top. */}
              {oldGridFailed && <div ref={gridFailedRef}>{renderPageFailed("pb-5 md:pb-8")}</div>}
              {view === "outfits" && loadingOutfits ? (
                <PiecesSkeleton size={cardSize} label={t.loading("outfits")} />
              ) : view === "pieces" && loadingProducts ? (
                <PiecesSkeleton size={cardSize} label={t.loading("pieces")} />
              ) : view === "outfits" ? (
                filteredOutfits.length > 0 ? (
                  <AnimateLaterCards>
                  <m.div
                    className={`${PIECES_GRID[cardSize]} stagger-children`}
                    variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
                    initial={instantGrid ? false : "hidden"}
                    animate="show"
                  >
                    {pagedOutfits.map((outfit, i) => (
                      <m.div
                        key={outfit.id}
                        variants={{ hidden: { opacity: 0, y: 16, filter: 'blur(8px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { type: 'spring' as const, bounce: 0.2, duration: 0.8 } } }}
                      >
                        <OutfitCard outfit={outfit} size={cardSize} priority={i < FIRST_ROW[cardSize]} />
                      </m.div>
                    ))}
                  </m.div>
                  </AnimateLaterCards>
                ) : (
                  <CatalogEmpty
                    view="outfits"
                    t={t.empty}
                    failed={outfitsFailed}
                    canClear={activeFiltersCount > 0 || searchQuery.trim() !== ""}
                    onClear={clearAll}
                    searchOnly={searchOnly}
                    onClearSearch={() => setSearchQuery("")}
                    signInHref={guestLikes ? signInHref : null}
                    onRetry={() => { setLoadingOutfits(true); setOutfitsFailed(false); setOutfitsAttempt((n) => n + 1); }}
                  />
                )
              ) : pagedItems.length > 0 ? (
                <AnimateLaterCards>
                <m.div
                  className={`${PIECES_GRID[cardSize]} stagger-children`}
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
                  initial={instantGrid ? false : "hidden"}
                  animate="show"
                >
                  {pagedItems.map(({ product, forcedVariant, key }, i) => (
                    <m.div
                      key={key}
                      variants={{ hidden: { opacity: 0, y: 16, filter: 'blur(8px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { type: 'spring' as const, bounce: 0.2, duration: 0.8 } } }}
                    >
                      <ProductCard product={product} initialVariant={forcedVariant} size={cardSize} priority={i < FIRST_ROW[cardSize]} />
                    </m.div>
                  ))}
                </m.div>
                </AnimateLaterCards>
              ) : (
                <CatalogEmpty
                  view="pieces"
                  t={t.empty}
                  failed={productsFailed}
                  canClear={activeFiltersCount > 0 || searchQuery.trim() !== ""}
                  onClear={clearAll}
                  searchOnly={searchOnly}
                  onClearSearch={() => setSearchQuery("")}
                  signInHref={guestLikes ? signInHref : null}
                  onRetry={piecesPages.retry}
                />
              )}

              {/* "Show more" failed below cards already shown: they stay, and this says so. */}
              {piecesFailed && !oldGridFailed && renderPageFailed("pt-5 md:pt-10")}

              {/* ── Show more — appends the next page below the current one, so the
                  catalog can be read straight through without paging ── */}
              {hasMore && (
                <div className="flex justify-center pt-5 md:pt-10">
                  <button
                    onClick={() => setExtraPages((n) => n + 1)}
                    className="w-full md:w-auto h-12 md:h-auto rounded-full bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border-strong)] text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:border-[var(--foreground)] md:hover:text-[var(--foreground)] md:px-6 md:py-3 text-[15px] md:text-xs md:tracking-[0.14em] md:uppercase font-medium transition-colors duration-200"
                  >
                    {t.loadMore}
                  </button>
                </div>
              )}

              {/* ── Pagination ── */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-1 md:gap-4 pt-3 md:pt-8 md:pb-6 md:border-t md:border-[var(--border)] md:mt-6">
                  {/* Phones: the page numbers first and this line under them (mockup v2 «Б · Подвал»). */}
                  <span className="order-last sm:order-none text-[13px] md:text-[10px] md:tracking-[0.14em] md:uppercase text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)]">
                    {t.showing(pageStart + 1, shownEnd, count, view)}
                  </span>
                  <nav aria-label={t.pages} className="flex flex-wrap items-center justify-center gap-1 max-w-full">
                    <button
                      onClick={() => goToPage(Math.max(1, page - 1))}
                      disabled={page === 1}
                      aria-label={t.previousPage}
                      className="w-11 h-11 md:w-8 md:h-8 flex items-center justify-center text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:text-[var(--foreground)] disabled:opacity-30 transition-colors"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="md:hidden" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                      <svg width="7" height="11" viewBox="0 0 7 11" fill="none" className="hidden md:block"><path d="M6 1L1 5.5L6 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                    {/* Phones: five slots, so the row of 44px circles fits 360px. */}
                    <div className="contents md:hidden">
                      {phonePageSlots(page, totalPages).map((p, i) =>
                        p === -1 ? (
                          <span key={`m-gap-${i}`} aria-hidden="true" className="w-6 text-center text-[13px] text-[var(--foreground-muted)]">…</span>
                        ) : (
                          <button
                            key={`m-${p}`}
                            onClick={() => goToPage(p)}
                            aria-current={page === p ? "page" : undefined}
                            className={`w-11 h-11 rounded-full flex items-center justify-center text-[14px] transition-colors duration-150 ${
                              page === p ? "bg-[var(--foreground)] text-[var(--background)] font-semibold" : "text-[var(--foreground)]"
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                    </div>
                    <div className="hidden md:contents">
                    {Array.from({ length: Math.min(totalPages, 7) }).map((_, i) => {
                      let p: number;
                      if (totalPages <= 7) {
                        p = i + 1;
                      } else if (page <= 4) {
                        p = i < 5 ? i + 1 : i === 5 ? -1 : totalPages;
                      } else if (page >= totalPages - 3) {
                        p = i === 0 ? 1 : i === 1 ? -1 : totalPages - 6 + i;
                      } else {
                        p = i === 0 ? 1 : i === 1 ? -1 : i === 5 ? -1 : i === 6 ? totalPages : page + i - 3;
                      }
                      if (p === -1) {
                        return <span key={`ellipsis-${i}`} className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center text-[9px] text-[var(--foreground-subtle)]">…</span>;
                      }
                      return (
                        <button
                          key={p}
                          onClick={() => goToPage(p)}
                          className={`w-9 h-9 md:w-8 md:h-8 flex items-center justify-center text-[10px] tracking-[0.08em] transition-colors duration-150 ${
                            page === p
                              ? "bg-[var(--foreground)] text-[var(--background)] rounded-lg"
                              : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}
                    </div>
                    <button
                      onClick={() => goToPage(Math.min(totalPages, page + 1))}
                      disabled={page === totalPages}
                      aria-label={t.nextPage}
                      className="w-11 h-11 md:w-8 md:h-8 flex items-center justify-center text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:text-[var(--foreground)] disabled:opacity-30 transition-colors"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="md:hidden" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                      <svg width="7" height="11" viewBox="0 0 7 11" fill="none" className="hidden md:block"><path d="M1 1L6 5.5L1 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  </nav>
                </div>
              )}
            </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ── AI Stylist drawer ── */}
      {stylistOpen && (
        <StylistDrawer
          isOpen={stylistOpen}
          onClose={() => setStylistOpen(false)}
          surface="browse"
          browseContext={browseContext}
        />
      )}

    </div>
  );
}

/**
 * Cards whose photo is fetched first, without waiting for layout: the first
 * row on the widest grid (a phone's first two rows). One of them is the
 * largest image on screen, the page's LCP.
 */
const FIRST_ROW: Record<CardSize, number> = { large: 4, small: 7 };

/**
 * Lets cards added after the first paint fade in (Show more, a new filter,
 * a list fetched in the browser) while the ones already in the server's HTML
 * stay as they were drawn. `AnimatePresence initial={false}` holds for the
 * whole life of the grid it wraps, so once the page is hydrated this hands the
 * cards a presence context that allows the entry animation again. A grid that
 * mounts on a view switch animates as before.
 */
function AnimateLaterCards({ children }: { children: ReactNode }) {
  const parent = useContext(PresenceContext);
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const value = useMemo(
    () => (parent && hydrated ? { ...parent, initial: undefined } : parent),
    [parent, hydrated],
  );
  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
}

/** The grid per card size (G2-20), pieces and outfits alike (G2-21): large is
 *  2 a row on a phone, 3 on a tablet, 4 from a laptop up; small is 3, 5 and 7,
 *  photo only. Pages end on a full row by these numbers (`COLUMNS` in
 *  card-size.ts): change them together. */
const PIECES_GRID: Record<CardSize, string> = {
  large: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-2.5 gap-y-5 md:gap-x-4 md:gap-y-9",
  small: "grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-1.5 md:gap-2",
};

function PiecesSkeleton({ size, label }: { size: CardSize; label: string }) {
  return (
    <div role="status" aria-label={label} className={PIECES_GRID[size]}>
      {Array.from({ length: size === "small" ? 14 : 8 }).map((_, i) => (
        <div key={i} className="animate-pulse">
          <div className={`bg-[var(--surface)] aspect-[4/5] w-full ${size === "small" ? "rounded-lg md:rounded-xl" : "rounded-xl md:rounded-2xl"}`} />
          {size === "large" && (
            <>
              <div className="bg-[var(--surface)] h-3 w-1/2 mt-3 rounded-full" />
              <div className="bg-[var(--surface)] h-3 w-3/4 mt-2 rounded-full" />
              <div className="bg-[var(--surface)] h-3 w-1/3 mt-2 rounded-full" />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** «Large / small» — two round 44px buttons in one capsule. */
function CardSizeToggle({ size, onChange }: { size: CardSize; onChange: (size: CardSize) => void }) {
  const t = useDict(BROWSE);
  const choices: { value: CardSize; label: string; icon: React.ReactNode }[] = [
    {
      value: "large",
      label: t.largeCards,
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.2" />
          <rect x="9" y="1.5" width="5.5" height="5.5" rx="1.2" />
          <rect x="1.5" y="9" width="5.5" height="5.5" rx="1.2" />
          <rect x="9" y="9" width="5.5" height="5.5" rx="1.2" />
        </svg>
      ),
    },
    {
      value: "small",
      label: t.smallCards,
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          {[1.5, 6.25, 11].flatMap((y) => [1.5, 6.25, 11].map((x) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="3.5" height="3.5" rx="0.8" />
          )))}
        </svg>
      ),
    },
  ];
  return (
    <div role="group" aria-label={t.cardSize} className="shrink-0 flex h-11 rounded-full bg-[var(--surface)] shadow-[inset_0_0_0_1px_var(--border)]">
      {choices.map((c) => {
        const on = size === c.value;
        return (
          <button
            key={c.value}
            type="button"
            onClick={() => onChange(c.value)}
            aria-pressed={on}
            aria-label={c.label}
            title={c.label}
            className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-200 ${
              on ? "text-[var(--background)]" : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {on && <span aria-hidden="true" className="absolute inset-[3px] rounded-full bg-[var(--foreground)]" />}
            <span className="relative">{c.icon}</span>
          </button>
        );
      })}
    </div>
  );
}

function FilterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M7 12h10M10 17h4" />
    </svg>
  );
}

/** Five page slots for phones: first, last, current, gaps (-1) between. */
function phonePageSlots(page: number, total: number): number[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  if (page <= 3) return [1, 2, 3, -1, total];
  if (page >= total - 2) return [1, -1, total - 2, total - 1, total];
  return [1, -1, page, -1, total];
}

/**
 * Nothing to show. Phones tell an empty result from a failed load (docs/wiki/design-system.md
 * §12.12): the error says so and offers "Try again". The way out fits what
 * emptied the list (G2-91): a word alone — "Clear search"; a guest's likes —
 * sign in; filters — "Clear all filters".
 */
function CatalogEmpty({
  view,
  t,
  failed,
  canClear,
  onClear,
  onRetry,
  searchOnly,
  onClearSearch,
  signInHref,
}: {
  view: View;
  t: BrowseWords["empty"];
  failed: boolean;
  canClear: boolean;
  onClear: () => void;
  onRetry: () => void;
  searchOnly: boolean;
  onClearSearch: () => void;
  /** Set for a guest with "Only my likes" on. */
  signInHref: string | null;
}) {
  const title = failed ? t.failedTitle : signInHref ? t.likesTitle : t.noneTitle(view);
  const text = failed
    ? t.failedText
    : signInHref
      ? t.likesText
      : searchOnly
        ? t.searchText
        : t.filtersText;
  const action: { label: string; onClick?: () => void; href?: string } | null = failed
    ? { label: t.tryAgain, onClick: onRetry }
    : signInHref
      ? { label: t.signIn, href: signInHref }
      : searchOnly
        ? { label: t.clearSearch, onClick: onClearSearch }
        : canClear
          ? { label: t.clearAll, onClick: onClear }
          : null;
  const phoneAction = "mt-5 h-11 px-5 inline-flex items-center rounded-full bg-[var(--foreground)] text-[var(--background)] text-[15px] font-semibold";
  const desktopAction = "text-xs text-[var(--foreground)] link-underline";
  return (
    <>
      <div role={failed ? "alert" : undefined} className="md:hidden rounded-2xl bg-[var(--surface)] px-6 py-12 text-center">
        <span className="mx-auto w-14 h-14 rounded-full bg-[var(--fg-overlay-08)] grid place-items-center text-[var(--foreground-muted)]">
          {failed ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" />
            </svg>
          )}
        </span>
        <h2 className="mt-4 text-[19px] font-semibold text-[var(--foreground)]">{title}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--foreground-muted)]">{text}</p>
        {action && (action.href
          ? <Link href={action.href} className={phoneAction}>{action.label}</Link>
          : <button onClick={action.onClick} className={phoneAction}>{action.label}</button>)}
      </div>
      <div className="hidden md:block">
        <div className="py-24 text-center bg-[var(--surface)] rounded-2xl border border-[var(--border)] mx-2">
          <p className="text-xl font-semibold text-[var(--foreground)] mb-2">{title}</p>
          <p className="text-sm text-[var(--foreground-muted)] mb-4">{text}</p>
          {action && (action.href
            ? <Link href={action.href} className={desktopAction}>{action.label}</Link>
            : <button onClick={action.onClick} className={desktopAction}>{action.label}</button>)}
        </div>
      </div>
    </>
  );
}
