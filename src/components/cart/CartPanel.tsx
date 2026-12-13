"use client";

import Link from "next/link";
import Image from "@/components/ui/Image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { CartItem, CartRetailer } from "@/lib/context/cart-context";
import type { Product } from "@/lib/types";
import { toCartRetailers } from "@/lib/cart-item";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { isRealPrice } from "@/lib/price";
import { shownTotal, type FormatPrice } from "@/lib/shown-total";
import { useOverlayPresence } from "@/lib/hooks/useOverlayPresence";
import { RETAILER_LINK_REL } from "@/lib/stores";
import { track } from "@/lib/analytics/track";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";
import { SHOP } from "@/lib/i18n/shop";

/**
 * The bag's words (G2-112): the header's bag (drawer and phone sheet) and the
 * `/cart` page. Store, brand and piece names stay as the store wrote them and
 * are marked `translate="no"`.
 */
export const CART = defineDict({
  en: {
    store: "Store",
    openOn: (name: string, store: string) => `Open ${name} on ${store}`,
    openAgainOn: (name: string, store: string) => `Open again ${name} on ${store}`,
    chooseStore: (name: string) => `Choose a store for ${name}`,
    stores: (n: number) => `${n} ${n === 1 ? "store" : "stores"}`,
    official: "Official",
    remove: (name: string) => `Remove ${name} from bag`,
    emptyTitle: "Your bag is empty",
    emptyText: "Build an outfit in the builder and add the look here, or pick pieces one by one.",
    browse: "Browse the catalogue",
    noStoreGroup: "No store link yet",
    openStore: (store: string) => `Open ${store}`,
    openStoreOf: (store: string, i: number, n: number) => `Open ${store} · ${i} of ${n}`,
    of: (i: number, n: number) => `${i} of ${n}`,
    progress: (done: number, total: number) => `${done} of ${total} ${total === 1 ? "store" : "stores"} opened`,
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
    opened: "opened",
    notOpened: "not opened yet",
    pickOnGoo: "Open the piece on GOO to pick a store",
    pickOnGooShort: "Open on GOO to pick a store",
    findStore: "Find a store",
    openedButton: "Opened",
    open: "Open",
    buyStep: "Buy step",
    noLinks: "None of these pieces has a store link yet. Open each one on GOO to pick a store.",
    allOpen: "Every store is open in its tab",
    startOver: "Start over",
    newTab: "Each store opens in a new tab. Buy there, come back here for the next one.",
    total: "Total",
    allOpenedStartOver: "All stores opened · Start over",
    next: "Next:",
    // The /cart page
    pageEyebrow: "Bag",
    pageTitle: "Your bag",
    totalPieces: (n: number) => `Total · ${n} ${n === 1 ? "piece" : "pieces"}`,
    totalItems: (n: number) => `Total (${n} ${n === 1 ? "item" : "items"})`,
    shipping: "Each piece is bought on the brand\u2019s own store — prices and shipping are theirs.",
    keepShopping: "Keep shopping",
    clearBag: "Clear bag",
    browseCatalog: "Browse the catalog",
  },
  uk: {
    store: "Магазин",
    openOn: (name: string, store: string) => `Відкрити ${name} у ${store}`,
    openAgainOn: (name: string, store: string) => `Відкрити ще раз ${name} у ${store}`,
    chooseStore: (name: string) => `Обрати магазин для ${name}`,
    stores: (n: number) => `${n} ${pluralUk(n, "магазин", "магазини", "магазинів")}`,
    official: "Офіційний",
    remove: (name: string) => `Прибрати ${name} з кошика`,
    emptyTitle: "Кошик порожній",
    emptyText: "Зберіть образ у конструкторі й додайте його сюди або оберіть речі по одній.",
    browse: "Перейти до каталогу",
    noStoreGroup: "Ще без посилання на магазин",
    openStore: (store: string) => `Відкрити ${store}`,
    openStoreOf: (store: string, i: number, n: number) => `Відкрити ${store} · ${i} з ${n}`,
    of: (i: number, n: number) => `${i} з ${n}`,
    progress: (done: number, total: number) => `Відкрито ${done} з ${total} ${pluralUk(total, "магазину", "магазинів", "магазинів")}`,
    pieces: (n: number) => `${n} ${pluralUk(n, "річ", "речі", "речей")}`,
    opened: "відкрито",
    notOpened: "ще не відкрито",
    pickOnGoo: "Відкрийте річ на GOO, щоб обрати магазин",
    pickOnGooShort: "Відкрийте на GOO, щоб обрати магазин",
    findStore: "Знайти магазин",
    openedButton: "Відкрито",
    open: "Відкрити",
    buyStep: "Покупка",
    noLinks: "У цих речей ще немає посилань на магазини. Відкрийте кожну на GOO, щоб обрати магазин.",
    allOpen: "Усі магазини відкриті у вкладках",
    startOver: "Почати знову",
    newTab: "Кожен магазин відкривається в новій вкладці. Купіть там і поверніться сюди по наступний.",
    total: "Разом",
    allOpenedStartOver: "Усі магазини відкрито · Почати знову",
    next: "Далі:",
    pageEyebrow: "Кошик",
    pageTitle: "Ваш кошик",
    totalPieces: (n: number) => `Разом · ${n} ${pluralUk(n, "річ", "речі", "речей")}`,
    totalItems: (n: number) => `Разом (${n} ${pluralUk(n, "річ", "речі", "речей")})`,
    shipping: "Кожну річ купують у магазині бренду — ціни й доставка там свої.",
    keepShopping: "Продовжити покупки",
    clearBag: "Очистити кошик",
    browseCatalog: "Перейти до каталогу",
  },
});

/* Inline SVG only — the project ships no icon library (docs/wiki/design-system.md §5.3). */

export function ExternalLinkIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.5 2.5h4v4" />
      <path d="M13.5 2.5L7.5 8.5" />
      <path d="M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3" />
    </svg>
  );
}

export function CloseIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M1.5 1.5L10.5 10.5M10.5 1.5L1.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * A cart's total as printed under its rows: each row's printed price added up
 * (G2-129), so "$64 + $130 + $214" totals "$408", never "$407".
 */
export function cartTotalText(items: CartItem[], format: FormatPrice, display: string) {
  return shownTotal(items.map((item) => ({ amount: item.price, currency: item.currency })), format, display);
}

/** Readable name for a store, falling back to its domain when unnamed. */
function storeLabel(store: CartRetailer, fallback = "Store") {
  if (store.name?.trim()) return store.name.trim();
  try {
    return new URL(store.url).hostname.replace(/^www\./, "");
  } catch {
    return fallback;
  }
}

/**
 * The stores of one piece. A cart saved before stores were kept holds a single
 * `retailerUrl`, so that one still reads as a store rather than disappearing.
 */
export function storesOf(item: CartItem): CartRetailer[] {
  if (item.retailers?.length) return item.retailers;
  return item.retailerUrl ? [{ name: "", url: item.retailerUrl }] : [];
}

/** Where the buy step sends a piece: its first store, else its page here. */
function openTarget(item: CartItem) {
  return storesOf(item)[0]?.url ?? `/product/${item.id}`;
}

/**
 * Fills in the stores of pieces saved before the cart kept them — one request
 * for the whole cart, answered from the CDN for five minutes, so an existing
 * cart offers a choice of stores without being emptied and refilled first.
 *
 * `enabled` keeps the request tied to the cart actually being on screen: the
 * header mounts on every page, and a closed drawer has nothing to ask about.
 */
export function useCartStores(items: CartItem[], enabled = true): CartItem[] {
  const [fetched, setFetched] = useState<Record<string, CartRetailer[]>>({});

  // `ids=` resolves at most 24, which is also more pieces than a cart holds.
  const missing = enabled
    ? items.filter((item) => !item.retailers && !(item.id in fetched)).map((item) => item.id).slice(0, 24)
    : [];
  const key = missing.join(",");

  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetch(`/api/products?ids=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((products: Product[]) => {
        if (!alive || !Array.isArray(products)) return;
        // Every id asked for is recorded, found or not, so a piece the catalog
        // no longer carries is not re-requested on each render.
        const next: Record<string, CartRetailer[]> = {};
        for (const id of key.split(",")) next[id] = [];
        for (const product of products) next[product.id] = toCartRetailers(product.retailers);
        setFetched((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [key]);

  return items.map((item) =>
    item.retailers || !fetched[item.id]?.length ? item : { ...item, retailers: fetched[item.id] },
  );
}

/** The phone row's store control: a soft pill, 34 px tall with a 44 px target. */
const PILL = "relative h-[34px] max-w-[160px] px-3 rounded-full bg-[var(--fg-overlay-08)] text-[var(--foreground)] text-[13px] flex items-center gap-1.5 after:absolute after:inset-x-0 after:-inset-y-[5px]";

interface StoreLinksProps {
  item: CartItem;
  /** `icon` — the desktop row's 32 px circle; `pill` — the phone row's soft pill. */
  variant: "icon" | "pill";
}

/**
 * Opening a piece counts towards the buy step. The mark waits until the click is
 * over (G2-88): marking re-renders the step's button to point at the next piece,
 * and the browser reads a link's href only after its click handlers have run, so
 * marking inside the click sent the buyer to the next piece instead of this one.
 */
const markOnOpen = (id: string) => () => { window.setTimeout(() => markOpened(id), 0); };

/** "Nike", or "Nike · Black" when the piece has a colour — two colours of one tee look alike otherwise. */
export function brandLine(item: CartItem) {
  const color = item.color?.trim();
  return color && color.toLowerCase() !== item.name.trim().toLowerCase() ? `${item.brand} · ${color}` : item.brand;
}

/**
 * Where a piece can be bought. A piece sold in several stores is not opened by
 * our guess: the button lists them and the buyer picks. One store means one
 * link and no menu in the way.
 */
export function StoreLinks({ item, variant }: StoreLinksProps) {
  const t = useDict(CART);
  const { formatPrice } = useCurrency();
  const toUsd = useToUsd();
  const [storesOpen, setStoresOpen] = useState(false);
  const storesOv = useOverlayPresence(storesOpen);
  const [openUpwards, setOpenUpwards] = useState(false);
  const storesRef = useRef<HTMLDivElement>(null);
  const storeButtonRef = useRef<HTMLButtonElement>(null);

  const stores = storesOf(item);
  const pill = variant === "pill";

  useEffect(() => {
    if (!storesOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (storesRef.current && !storesRef.current.contains(e.target as Node)) setStoresOpen(false);
    };
    // Capture, and mark the key as used: the bag sheet around the menu closes
    // on Escape too, and one press should close only the menu.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setStoresOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [storesOpen]);

  // A row near the bottom of a drawer has no room below it, and the list it
  // sits in scrolls, so the menu would open into nothing.
  const toggleStores = () => {
    const box = storeButtonRef.current?.getBoundingClientRect();
    if (box) setOpenUpwards(box.bottom > window.innerHeight * 0.6);
    setStoresOpen((open) => !open);
  };

  if (stores.length === 1) {
    return pill ? (
      <a
        href={stores[0].url}
        target="_blank"
        rel={RETAILER_LINK_REL}
        onClick={markOnOpen(item.id)}
        aria-label={t.openOn(item.name, storeLabel(stores[0], t.store))}
        className={PILL}
      >
        <span className="truncate" translate="no">{storeLabel(stores[0], t.store)}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
          <path d="M8 16L16 8M9 8h7v7" />
        </svg>
      </a>
    ) : (
      <a
        href={stores[0].url}
        target="_blank"
        rel={RETAILER_LINK_REL}
        onClick={markOnOpen(item.id)}
        aria-label={t.openOn(item.name, storeLabel(stores[0], t.store))}
        className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors"
      >
        <ExternalLinkIcon />
      </a>
    );
  }

  if (stores.length === 0) return null;

  return (
    <div ref={storesRef} className="relative">
      {pill ? (
        <button
          ref={storeButtonRef}
          onClick={toggleStores}
          aria-label={t.chooseStore(item.name)}
          aria-expanded={storesOpen}
          className={PILL}
        >
          {t.stores(stores.length)}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            className={`shrink-0 transition-transform ${storesOpen ? "rotate-180" : ""}`}>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      ) : (
        <button
          ref={storeButtonRef}
          onClick={toggleStores}
          aria-label={t.chooseStore(item.name)}
          aria-expanded={storesOpen}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            storesOpen
              ? "text-[var(--foreground)] bg-[var(--fg-overlay-05)]"
              : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
          }`}
        >
          <ExternalLinkIcon />
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[8px] font-bold flex items-center justify-center">
            {stores.length}
          </span>
        </button>
      )}

      {storesOv.rendered && (
        <div
          role="menu"
          onTransitionEnd={storesOv.onTransitionEnd}
          className={storesOv.cls(
            `ov-pop absolute right-0 z-30 ${pill ? "w-[240px] rounded-2xl" : "w-[210px] rounded-xl border border-[var(--border)]"} bg-[var(--background)] overflow-hidden ${
              openUpwards ? "ov-pop-up bottom-full mb-2" : "top-full mt-2"
            }`
          )}
          style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.28)" }}
        >
          <p className={pill
            ? "px-4 pt-3 pb-1 text-[13px] text-[var(--foreground-muted)]"
            : "px-3 pt-3 pb-2 text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]"}>
            {t.stores(stores.length)}
          </p>
          <ul>
            {stores.map((store) => (
              <li key={store.url}>
                <a
                  href={store.url}
                  target="_blank"
                  rel={RETAILER_LINK_REL}
                  role="menuitem"
                  onClick={() => { markOnOpen(item.id)(); setStoresOpen(false); }}
                  className={`flex items-center justify-between gap-3 ${pill ? "min-h-12 px-4 py-2" : "px-3 py-2.5"} hover:bg-[var(--fg-overlay-05)] transition-colors`}
                >
                  <span className="min-w-0">
                    <span className={`block ${pill ? "text-[15px]" : "text-[12px]"} font-medium text-[var(--foreground)] truncate`} translate="no">{storeLabel(store, t.store)}</span>
                    {store.isOfficial && (
                      <span className={pill
                        ? "block text-[12px] text-[var(--foreground-muted)]"
                        : "block text-[9px] tracking-[0.16em] uppercase text-[var(--foreground-subtle)] mt-0.5"}>
                        {t.official}
                      </span>
                    )}
                  </span>
                  {/* A store without a real price shows none (G2-98): no "€1.58", no "$0". */}
                  {typeof store.price === "number" && isRealPrice(store.price, store.currency, toUsd) && (
                    <span className={`shrink-0 ${pill ? "text-[14px]" : "text-[12px]"} text-[var(--foreground-muted)]`}>
                      {formatPrice(store.price, store.currency)}
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const isShown = (el: Element) => el.getClientRects().length > 0;

/**
 * Takes a piece out of the bag and puts focus where the keyboard expects it
 * (G2-137): on the next piece's remove button, the previous one's if it was
 * the last, and on the bag's heading once nothing is left. Without this the
 * pressed button vanishes and focus falls to <body>, back at the top of the
 * page. Works for every list here — the drawer, the phone sheet and /cart's
 * store groups: the list is the nearest `[data-bag-list]` (else `ul`/`ol`),
 * and of a page's phone and desktop copies only the visible one counts.
 */
export function removeKeepingFocus(button: HTMLElement, id: string, onRemove: (id: string) => void) {
  const list = button.closest("[data-bag-list]") ?? button.closest("ul, ol");
  const ids = list
    ? [...list.querySelectorAll<HTMLElement>("[data-bag-remove]")].filter(isShown).map((b) => b.dataset.bagRemove ?? "")
    : [];
  const at = ids.indexOf(id);
  const nextId = at >= 0 ? (ids[at + 1] ?? ids[at - 1]) : undefined;
  const dialog = button.closest<HTMLElement>("[role=dialog]");
  const scope: ParentNode = dialog ?? document;

  // Render the shorter list now, so the next button can be found and focused.
  flushSync(() => onRemove(id));

  const next = nextId
    ? [...scope.querySelectorAll<HTMLElement>("[data-bag-remove]")].find((b) => b.dataset.bagRemove === nextId && isShown(b))
    : undefined;
  if (next) { next.focus(); return; }
  // Nothing left: the page's heading, or the dialog's own (its name if it has no heading).
  const heading = [...scope.querySelectorAll<HTMLElement>(dialog ? "[data-bag-heading], h1, h2" : "[data-bag-heading]")].find(isShown) ?? dialog;
  if (!heading) return;
  // A landing spot, not a control: no ring, like <main> after "Skip to content".
  if (!heading.hasAttribute("tabindex")) {
    heading.setAttribute("tabindex", "-1");
    heading.style.outline = "none";
  }
  heading.focus();
}

interface CartRowProps {
  item: CartItem;
  onRemove: (id: string) => void;
  /** Lets the drawer close itself when the row navigates to the product page. */
  onNavigate?: () => void;
}

/**
 * One line of the bag on desktop: photo, name, brand, price, and the two things
 * a user actually does with a piece — go to a store that carries it, or take it
 * out. Removal stays out of the way until hover on desktop, and is always
 * reachable on touch, where there is no hover to reveal it.
 */
export function CartRow({ item, onRemove, onNavigate }: CartRowProps) {
  const t = useDict(CART);
  const shop = useDict(SHOP);
  const { formatPrice } = useCurrency();

  return (
    <li className="group relative flex items-center gap-3 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] transition-colors duration-200">
      <Link href={`/product/${item.id}`} onClick={onNavigate} className="flex items-center gap-3 flex-1 min-w-0">
        {/* bg-white is the measured backdrop of a catalog cut-out, see docs/wiki/design-system.md §1 */}
        <div className="w-[60px] h-[60px] shrink-0 rounded-lg bg-white overflow-hidden">
          <Image src={item.imageUrl} alt={item.name} width={60} height={60}
            className="w-full h-full object-contain p-1" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-medium text-[var(--foreground)] leading-snug line-clamp-1" translate="no">{item.name}</p>
          <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mt-1 truncate" translate="no">{brandLine(item)}</p>
          <p className="text-[13px] text-[var(--foreground)] mt-1.5">{item.price > 0 ? formatPrice(item.price, item.currency) : shop.noPrice}</p>
        </div>
      </Link>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          onClick={(e) => removeKeepingFocus(e.currentTarget, item.id, onRemove)}
          data-bag-remove={item.id}
          aria-label={t.remove(item.name)}
          className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--foreground-subtle)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-[color,background-color,border-color,opacity] opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        >
          <CloseIcon size={11} />
        </button>

        <StoreLinks item={item} variant="icon" />
      </div>
    </li>
  );
}

/**
 * One line of the bag on a phone (mockup v2 «Б · Корзина»): a tall photo, brand
 * over name, the price, and the store as a pill under them. Rows are divided by
 * a hairline, not framed — the sheet or plaque around them is the frame.
 */
export function BagRow({ item, onRemove, onNavigate }: CartRowProps) {
  const t = useDict(CART);
  const shop = useDict(SHOP);
  const { formatPrice } = useCurrency();

  return (
    <li className="flex gap-3 py-3 not-first:shadow-[inset_0_1px_0_var(--border)]">
      {/* The name below is the same link; this one is for the thumb, not the reader. */}
      <Link href={`/product/${item.id}`} onClick={onNavigate} tabIndex={-1} aria-hidden="true"
        className="w-[72px] h-[92px] shrink-0 rounded-xl bg-white overflow-hidden">
        <Image src={item.imageUrl} alt="" width={72} height={92}
          className="w-full h-full object-contain p-1" />
      </Link>
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-1.5">
          <Link href={`/product/${item.id}`} onClick={onNavigate} className="flex-1 min-w-0">
            <span className="block text-[12px] text-[var(--foreground-muted)] truncate" translate="no">{brandLine(item)}</span>
            <span className="block mt-px text-[15px] font-medium text-[var(--foreground)] truncate" translate="no">{item.name}</span>
          </Link>
          <button
            onClick={(e) => removeKeepingFocus(e.currentTarget, item.id, onRemove)}
            data-bag-remove={item.id}
            aria-label={t.remove(item.name)}
            className="-mt-2.5 -mr-2.5 w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--foreground-muted)]"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </button>
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[15px] font-semibold text-[var(--foreground)]">{item.price > 0 ? formatPrice(item.price, item.currency) : shop.noPrice}</span>
          <StoreLinks item={item} variant="pill" />
        </div>
      </div>
    </li>
  );
}

/** The empty bag on a phone (mockup v2 «Б · Корзина — пусто»); the page puts it on a plaque. */
export function BagEmpty({ onNavigate, headingLevel = 3 }: {
  onNavigate?: () => void;
  /** 3 under the sheet's h2; /cart passes 2, its heading being the h1 (G2-137). */
  headingLevel?: 2 | 3;
}) {
  const t = useDict(CART);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="flex flex-col items-center text-center">
      <span className="w-16 h-16 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-center text-[var(--foreground-muted)]">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8h12l-1 12H7L6 8Z" />
          <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
        </svg>
      </span>
      <Heading className="mt-[18px] text-[19px] font-semibold text-[var(--foreground)]">{t.emptyTitle}</Heading>
      <p className="mt-1.5 text-[14px] leading-normal text-[var(--foreground-muted)]">
        {t.emptyText}
      </p>
      <Link href="/browse" onClick={onNavigate}
        className="mt-[22px] h-[46px] px-[22px] rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center text-[15px] font-semibold">
        {t.browse}
      </Link>
    </div>
  );
}

/* ── The buy step: stores, one at a time ─────────────────────────────────────
 *
 * Every piece is bought on its own store, so the bag's job is to get the buyer
 * to each store once. It used to be one "Open all" button, and a browser lets a
 * site open one tab per click: the first store opened, the rest were blocked,
 * and the buyer left with one piece (G2-22). Now the bag is grouped by store and
 * each store is its own step — a plain link, which no pop-up blocker touches —
 * checked off once opened (Давид 06.12, вариант А).
 *
 * What has been opened lives in sessionStorage: it is this tab's shopping trip,
 * survives a reload and a trip to the store and back, and is gone tomorrow.
 */

const OPENED_KEY = "goo-cart-opened";
const EMPTY: readonly string[] = [];
let openedIds: readonly string[] | null = null;
const listeners = new Set<() => void>();

function readOpened(): readonly string[] {
  if (openedIds) return openedIds;
  try {
    const raw = JSON.parse(sessionStorage.getItem(OPENED_KEY) ?? "[]");
    openedIds = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    openedIds = [];
  }
  return openedIds;
}

function writeOpened(next: readonly string[]) {
  openedIds = next;
  try { sessionStorage.setItem(OPENED_KEY, JSON.stringify(next)); } catch {}
  listeners.forEach((fn) => fn());
}

function subscribeOpened(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Marks a piece as opened in its store. */
export function markOpened(id: string) {
  // Every store link in the bag passes through here on its click.
  track("shop_click", { targetId: id, source: "bag" });
  const now = readOpened();
  if (!now.includes(id)) writeOpened([...now, id]);
}

/** Starts the buy step over — after "Clear bag", or when the buyer asks. */
export function resetOpened() {
  writeOpened([]);
}

/** The ids opened in this tab; empty on the server and in the first client frame. */
export function useOpenedIds(): readonly string[] {
  return useSyncExternalStore(subscribeOpened, readOpened, () => EMPTY);
}

export interface StoreGroup {
  /** The store's hostname, or "" for pieces with no store link. */
  key: string;
  label: string;
  items: CartItem[];
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * The bag by store, in the order pieces were added. A piece goes to its first
 * store — the official one when there is one (`toCartRetailers`). Pieces with no
 * store link come last, in a group of their own that is not a store to open.
 */
export function groupByStore(items: CartItem[]): StoreGroup[] {
  const groups = new Map<string, StoreGroup>();
  const loose: CartItem[] = [];
  for (const item of items) {
    const store = storesOf(item)[0];
    if (!store) { loose.push(item); continue; }
    const key = hostOf(store.url);
    const group = groups.get(key);
    if (group) {
      group.items.push(item);
      if (!group.label && store.name?.trim()) group.label = store.name.trim();
    } else {
      groups.set(key, { key, label: store.name?.trim() ?? "", items: [item] });
    }
  }
  const out = [...groups.values()].map((g) => ({ ...g, label: g.label || g.key }));
  // The no-link group's label is the reader's language, put in where it is shown.
  if (loose.length) out.push({ key: "", label: "", items: loose });
  return out;
}

/**
 * Where the buyer is in the buy step: how many stores are done and which piece
 * opens next. A store is done when every piece of it has been opened.
 */
export function useStoreRun(items: CartItem[]) {
  const opened = useOpenedIds();
  const groups = groupByStore(items);
  const stores = groups.filter((g) => g.key);
  const isOpened = (id: string) => opened.includes(id);
  const isDone = (g: StoreGroup) => g.items.every((item) => isOpened(item.id));
  const doneCount = stores.filter(isDone).length;
  const nextGroup = stores.find((g) => !isDone(g));
  const nextItem = nextGroup?.items.find((item) => !isOpened(item.id));
  return { groups, stores, doneCount, nextGroup, nextItem, isOpened, isDone };
}

function CheckIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** A store's place in the step: its number, or a filled check once it is done. */
function StepMark({ n, done }: { n: number; done: boolean }) {
  return done ? (
    <span className="w-7 h-7 shrink-0 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center">
      <CheckIcon />
    </span>
  ) : (
    <span className="w-7 h-7 shrink-0 rounded-full border border-[var(--border-strong)] text-[var(--foreground-muted)] text-[12px] font-semibold flex items-center justify-center">
      {n}
    </span>
  );
}

type CartWords = typeof CART.en;

/** "Open Zara", or "Open Zara · 2 of 3" while a store with several pieces is half done. */
function nextLabel(t: CartWords, group: StoreGroup, item: CartItem) {
  if (group.items.length === 1) return t.openStore(group.label);
  return t.openStoreOf(group.label, group.items.indexOf(item) + 1, group.items.length);
}

/** Segments, one per store, filled as stores are done. */
function ProgressSegments({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < done ? "bg-[var(--foreground)]" : "bg-[var(--fg-overlay-08)]"}`} />
      ))}
    </div>
  );
}

/**
 * The one primary action of the bag: open the next store. A link, not
 * window.open, so it is never blocked; it marks the piece as it opens.
 */
function NextStoreLink({ group, item, className }: { group: StoreGroup; item: CartItem; className: string }) {
  const t = useDict(CART);
  return (
    <a href={openTarget(item)} target="_blank" rel={RETAILER_LINK_REL} onClick={markOnOpen(item.id)} className={className}>
      <span className="truncate">
        {t.open} <span translate="no">{group.label}</span>
        {group.items.length > 1 && ` · ${t.of(group.items.indexOf(item) + 1, group.items.length)}`}
      </span>
      <ExternalLinkIcon size={14} />
    </a>
  );
}

interface StoreGroupsProps {
  items: CartItem[];
  onRemove: (id: string) => void;
}

/**
 * The bag as a list of stores (desktop): each store a card with its step
 * number, name, piece count and subtotal, then its pieces. Each piece has its
 * own "Open" link, so a store can also be done piece by piece, in any order.
 */
export function StoreGroups({ items, onRemove }: StoreGroupsProps) {
  const t = useDict(CART);
  const shop = useDict(SHOP);
  const { formatPrice, currency } = useCurrency();
  const { groups, isOpened, isDone } = useStoreRun(items);

  return (
    <ol data-bag-list className="flex flex-col gap-3">
      {/* Stores come first and the no-link group last, so a store's step is its index + 1. */}
      {groups.map((group, i) => {
        const store = Boolean(group.key);
        const done = store && isDone(group);
        return (
          <li key={group.key || "none"} className="rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
              {store ? <StepMark n={i + 1} done={done} /> : null}
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[var(--foreground)] truncate" translate={store ? "no" : undefined}>{group.label || t.noStoreGroup}</p>
                <p className="text-[12px] text-[var(--foreground-muted)]">
                  {store
                    ? `${t.pieces(group.items.length)} · ${done ? t.opened : t.notOpened}`
                    : t.pickOnGoo}
                </p>
              </div>
              <p className="text-[14px] font-semibold text-[var(--foreground)] shrink-0">
                {cartTotalText(group.items, formatPrice, currency)}
              </p>
            </div>
            <ul className="flex flex-col p-1.5">
              {group.items.map((item) => {
                const opened = isOpened(item.id);
                return (
                  <li key={item.id} className="group flex items-center gap-3 p-1.5 rounded-lg hover:bg-[var(--fg-overlay-05)] transition-colors">
                    <Link href={`/product/${item.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                      {/* bg-white is the measured backdrop of a catalog cut-out, see docs/wiki/design-system.md §1 */}
                      <div className="w-[56px] h-[56px] shrink-0 rounded-lg bg-white overflow-hidden">
                        <Image src={item.imageUrl} alt={item.name} width={56} height={56} className="w-full h-full object-contain p-1" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium text-[var(--foreground)] leading-snug line-clamp-1" translate="no">{item.name}</p>
                        <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mt-1 truncate" translate="no">{brandLine(item)}</p>
                        <p className="text-[13px] text-[var(--foreground)] mt-1">{item.price > 0 ? formatPrice(item.price, item.currency) : shop.noPrice}</p>
                      </div>
                    </Link>
                    <button
                      onClick={(e) => removeKeepingFocus(e.currentTarget, item.id, onRemove)}
                      data-bag-remove={item.id}
                      aria-label={t.remove(item.name)}
                      className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[var(--foreground-subtle)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-[color,background-color,opacity] opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <CloseIcon size={11} />
                    </button>
                    {!store ? (
                      <Link href={`/product/${item.id}`}
                        className="h-9 px-3.5 shrink-0 rounded-xl border border-[var(--border)] flex items-center text-[12px] font-medium text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors">
                        {t.findStore}
                      </Link>
                    ) : <a
                      href={openTarget(item)}
                      target="_blank"
                      rel={RETAILER_LINK_REL}
                      onClick={markOnOpen(item.id)}
                      aria-label={opened ? t.openAgainOn(item.name, group.label) : t.openOn(item.name, group.label)}
                      className={`h-9 px-3.5 shrink-0 rounded-xl border flex items-center gap-1.5 text-[12px] font-medium transition-colors ${
                        opened
                          ? "border-transparent text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
                          : "border-[var(--border)] text-[var(--foreground)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      {opened ? <><CheckIcon size={12} /> {t.openedButton}</> : <>{t.open} <ExternalLinkIcon size={12} /></>}
                    </a>}
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The bag as a list of stores on a phone: one plaque per store (§12.2), the
 * store's step and name over its pieces, divided by hairlines (§12.1 rule 3).
 */
export function StoreGroupsPhone({ items, onRemove }: StoreGroupsProps) {
  const t = useDict(CART);
  const shop = useDict(SHOP);
  const { formatPrice, currency } = useCurrency();
  const { groups, isOpened, isDone } = useStoreRun(items);

  return (
    <ol data-bag-list className="flex flex-col gap-2.5">
      {/* Stores come first and the no-link group last, so a store's step is its index + 1. */}
      {groups.map((group, i) => {
        const store = Boolean(group.key);
        const done = store && isDone(group);
        return (
          <li key={group.key || "none"} className="rounded-2xl bg-[var(--surface)] px-4">
            <div className="flex items-center gap-3 py-3">
              {store ? <StepMark n={i + 1} done={done} /> : null}
              <div className="flex-1 min-w-0">
                <p className="text-[16px] font-semibold text-[var(--foreground)] truncate" translate={store ? "no" : undefined}>{group.label || t.noStoreGroup}</p>
                <p className="text-[13px] text-[var(--foreground-muted)]">
                  {store
                    ? `${t.pieces(group.items.length)} · ${cartTotalText(group.items, formatPrice, currency)}`
                    : t.pickOnGooShort}
                </p>
              </div>
            </div>
            <ul>
              {group.items.map((item) => {
                const opened = isOpened(item.id);
                return (
                  <li key={item.id} className="flex gap-3 py-3 shadow-[inset_0_1px_0_var(--border)]">
                    <Link href={`/product/${item.id}`} tabIndex={-1} aria-hidden="true"
                      className="w-[64px] h-[80px] shrink-0 rounded-xl bg-white overflow-hidden">
                      <Image src={item.imageUrl} alt="" width={64} height={80} className="w-full h-full object-contain p-1" />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-1.5">
                        <Link href={`/product/${item.id}`} className="flex-1 min-w-0">
                          <span className="block text-[12px] text-[var(--foreground-muted)] truncate" translate="no">{brandLine(item)}</span>
                          <span className="block mt-px text-[15px] font-medium text-[var(--foreground)] truncate" translate="no">{item.name}</span>
                        </Link>
                        <button
                          onClick={(e) => removeKeepingFocus(e.currentTarget, item.id, onRemove)}
                          data-bag-remove={item.id}
                          aria-label={t.remove(item.name)}
                          className="-mt-2.5 -mr-2.5 w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--foreground-muted)]"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                            <path d="M7 7l10 10M17 7L7 17" />
                          </svg>
                        </button>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[15px] font-semibold text-[var(--foreground)]">{item.price > 0 ? formatPrice(item.price, item.currency) : shop.noPrice}</span>
                        {!store ? (
                          <Link href={`/product/${item.id}`} className={PILL}>{t.findStore}</Link>
                        ) : (
                          <a
                            href={openTarget(item)}
                            target="_blank"
                            rel={RETAILER_LINK_REL}
                            onClick={markOnOpen(item.id)}
                            aria-label={opened ? t.openAgainOn(item.name, group.label) : t.openOn(item.name, group.label)}
                            className={`${PILL} ${opened ? "bg-transparent text-[var(--foreground-muted)]" : ""}`}
                          >
                            {opened ? <><CheckIcon size={12} /> {t.openedButton}</> : <>{t.open} <ExternalLinkIcon size={12} /></>}
                          </a>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The buy step on desktop — the bag page's sidebar and the header drawer: how
 * many stores are opened and one button for the next. When every store is
 * open it says so and offers to start over.
 */
export function OpenAllPanel({ items }: { items: CartItem[] }) {
  const t = useDict(CART);
  const { stores, doneCount, nextGroup, nextItem } = useStoreRun(items);
  const total = stores.length;

  return (
    <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">{t.buyStep}</p>
      {total === 0 ? (
        <p className="mt-2 text-[13px] text-[var(--foreground-muted)] leading-relaxed">
          {t.noLinks}
        </p>
      ) : (
        <>
          <p className="mt-2 mb-3 text-[15px] font-semibold text-[var(--foreground)]" aria-live="polite">
            {t.progress(doneCount, total)}
          </p>
          <ProgressSegments done={doneCount} total={total} />
          {nextGroup && nextItem ? (
            <NextStoreLink
              group={nextGroup}
              item={nextItem}
              className="mt-4 w-full h-11 px-4 rounded-xl flex items-center justify-center gap-2 text-[13px] font-semibold bg-[var(--foreground)] text-[var(--background)] hover:opacity-90 transition-opacity"
            />
          ) : (
            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[13px] font-medium text-[var(--foreground)]">
                <CheckIcon size={14} /> {t.allOpen}
              </p>
              <button onClick={resetOpened} className="text-[12px] text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors">
                {t.startOver}
              </button>
            </div>
          )}
          <p className="mt-3 text-[12px] text-[var(--foreground-muted)] leading-relaxed">
            {t.newTab}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * The buy step on a phone, in the header's bag sheet: the total, progress and
 * one pill for the next store.
 */
export function BagCheckout({ items, total }: { items: CartItem[]; total: string }) {
  const t = useDict(CART);
  const { stores, doneCount, nextGroup, nextItem } = useStoreRun(items);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[14px] text-[var(--foreground-muted)]" aria-live="polite">
          {stores.length > 0 ? t.progress(doneCount, stores.length) : t.total}
        </span>
        <span className="text-[18px] font-semibold text-[var(--foreground)]">{total}</span>
      </div>
      {stores.length > 0 && (
        <div className="mt-2.5"><ProgressSegments done={doneCount} total={stores.length} /></div>
      )}
      {nextGroup && nextItem ? (
        <NextStoreLink
          group={nextGroup}
          item={nextItem}
          className="mt-3 w-full h-12 px-5 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center gap-2 text-[15px] font-semibold"
        />
      ) : stores.length > 0 ? (
        <button onClick={resetOpened}
          className="mt-3 w-full h-12 rounded-full bg-[var(--fg-overlay-08)] flex items-center justify-center gap-2 text-[15px] font-medium text-[var(--foreground)]">
          <CheckIcon size={14} /> {t.allOpenedStartOver}
        </button>
      ) : null}
    </div>
  );
}

/**
 * The phone bag page's progress strip: sticks under the header while the stores
 * scroll by, so "1 of 3 stores opened" and the next store are always one tap
 * away (Давид 06.12). A floating panel, §12.2.
 */
export function StoreRunBar({ items }: { items: CartItem[] }) {
  const t = useDict(CART);
  const { stores, doneCount, nextGroup, nextItem } = useStoreRun(items);
  if (stores.length === 0) return null;

  return (
    <div className="sticky top-[62px] z-30 rounded-2xl border border-[var(--border)] bg-[var(--surface-overlay-92)] backdrop-blur-md px-3 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          {/* Wraps instead of cutting: "Відкрито 0 з 2 магазинів" is wider than 360 leaves (G2-134). */}
          <p className="text-[14px] leading-snug font-semibold text-[var(--foreground)] text-balance" aria-live="polite">
            {t.progress(doneCount, stores.length)}
          </p>
          <div className="mt-1.5"><ProgressSegments done={doneCount} total={stores.length} /></div>
        </div>
        {nextGroup && nextItem ? (
          <a
            href={openTarget(nextItem)}
            target="_blank"
            rel={RETAILER_LINK_REL}
            onClick={markOnOpen(nextItem.id)}
            aria-label={nextLabel(t, nextGroup, nextItem)}
            className="h-11 max-w-[55%] px-4 shrink-0 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center gap-1.5 text-[14px] font-semibold"
          >
            <span className="truncate">{t.next} <span translate="no">{nextGroup.label}</span></span>
            <ExternalLinkIcon size={13} />
          </a>
        ) : (
          <button onClick={resetOpened}
            className="h-11 px-4 shrink-0 rounded-full bg-[var(--fg-overlay-08)] flex items-center gap-1.5 text-[14px] font-medium text-[var(--foreground)]">
            <CheckIcon size={13} /> {t.startOver}
          </button>
        )}
      </div>
    </div>
  );
}
