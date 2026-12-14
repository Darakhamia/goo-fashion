"use client";

import Link from "next/link";
import { memo, useEffect, useState, useMemo, useSyncExternalStore } from "react";
import ProductImage from "./ProductImage";
import { m } from "framer-motion";
import { Product, ProductSwatch, CropData } from "@/lib/types";
import { photoBackdrop } from "@/lib/image";
import { useLikes } from "@/lib/context/likes-context";
import { useAuth } from "@/lib/context/auth-context";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { SHOP } from "@/lib/i18n/shop";
import { hasPrice, itemPriceRange, piecePrice, priceRangeText, storeCountText } from "@/lib/price";
import { useCart } from "@/lib/context/cart-context";
import { toCartItem } from "@/lib/cart-item";
import { displayedProduct } from "@/lib/variant-display";
import { useHoverImageCycle, ImageCycleDots, CYCLE_SLIDE_MS } from "@/lib/hooks/useHoverImageCycle";

// The card's own classes live in globals.css (section "Карточка товара"): as a
// CSS module they were a separate stylesheet the browser waited for before the
// first paint (G2-163).
const css = {
  card: "pc",
  photo: "pc-photo",
  badge: "pc-badge",
  badgeText: "pc-badge-text",
  like: "pc-like",
  likeCircle: "pc-like-circle",
  info: "pc-info",
  brand: "pc-brand",
  name: "pc-name",
  priceRow: "pc-price-row",
  price: "pc-price",
  meta: "pc-meta",
} as const;

interface ProductCardProps {
  product: Product;
  showBrand?: boolean;
  initialVariant?: ProductSwatch | null;
  /** The Browse shop window (G2-20): "large" is a frameless card with the
   *  name and price under the photo, "small" is the photo and heart alone.
   *  Left out, the card keeps the look every other page uses. */
  size?: "large" | "small";
  /** The card is in the first row: its first photo loads at once, with high
   *  priority, instead of lazily (G2-102). */
  priority?: boolean;
}

function ProductCard({ product, showBrand = true, initialVariant = null, size, priority = false }: ProductCardProps) {
  const { isProductLiked, toggleProductLike } = useLikes();
  const { isLoggedIn, signUp } = useAuth();
  const { formatPrice } = useCurrency();
  const toUsd = useToUsd();
  const { locale } = useLocale();
  const t = useDict(SHOP);
  const { addToCart, isInCart, removeFromCart } = useCart();
  const liked = isProductLiked(product.id);

  const handleLike = () => {
    if (!isLoggedIn) { signUp("save-piece"); return; }
    toggleProductLike(product.id);
  };

  // The colour this card stands for. Nothing on the card switches it, so it is
  // simply the one the grid asked for.
  const activeVariant = initialVariant;

  const currentId = activeVariant ? activeVariant.id : product.id;
  const inCart = isInCart(currentId);

  const handleAddToCart = () => {
    if (inCart) {
      removeFromCart(currentId);
    } else {
      addToCart(
        toCartItem(
          product,
          activeVariant
            ? { id: currentId, name: activeVariant.name, imageUrl: activeVariant.imageUrl, price: activeVariant.priceMin, color: activeVariant.colorName }
            // A landing card leaves `imageUrl` out when it is the first of
            // `images` (G2-143): then that first photo.
            : { imageUrl: product.imageUrl || product.images?.[0] },
          toUsd,
        ),
      );
    }
  };

  // What this card shows once a colour has been chosen: the variant is its own
  // product row, so its name, price and photos all come with it.
  const shown = useMemo(() => displayedProduct(product, { variant: activeVariant }), [product, activeVariant]);

  // As the shop window shows it (G2-93, via displayedProduct): no brand again,
  // no capitals, no article number.
  const displayName     = shown.name;
  // A product can come in with no brand (G2-107): then no brand line, no
  // empty <h3>, and no "by " with nothing after it.
  const brand           = (product.brand ?? "").trim();
  const photoAlt        = brand ? t.byBrand(displayName, brand) : displayName;
  const displayPriceMax = shown.priceMax;
  const linkHref        = `/product/${activeVariant ? activeVariant.id : product.id}`;

  const allImages = shown.images;

  const [isHovered, setIsHovered] = useState(false);
  const activeIdx = useHoverImageCycle(allImages.length, isHovered, activeVariant?.id ?? product.id);

  // Only the first photo is fetched until a pointer comes onto the card: the
  // others are shown by a hover cycle alone, which a phone never starts, so
  // fetching them up front cost a phone 2–3 photos per card (G2-104). The
  // cycle waits 3 s before its first slide, time enough to fetch the next one.
  const [loadRest, setLoadRest] = useState(false);
  const hoverStart = () => { setLoadRest(true); setIsHovered(true); };
  // Until then — or until the keyboard comes onto the card — nothing that only
  // shows on hover is drawn at all: the other slides (empty boxes), the pips,
  // and on desktop the bag button, the heart's desktop icon and the stores
  // strip, all at opacity 0 until hover. They were about 3 KB of HTML a card,
  // over a third of a landing page of 96 (G2-143). The strip keeps its full
  // width, so the first photo sits exactly where it did.
  const shownSlides = loadRest ? allImages : allImages.slice(0, 1);
  // What mounts on the first hover mounts under the pointer, where
  // `group-hover` would show it at once. It is held hidden for a frame and
  // then let go, so it fades in over its 200–300 ms as it always did.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!loadRest) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setRevealed(true));
    });
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
  }, [loadRest]);
  const onHover = revealed ? " md:group-hover:opacity-100" : "";
  const focusStart = () => setLoadRest(true);

  // A card that came in the server's HTML is there before any script runs: it
  // gets no entrance animation, since that would hold it at opacity 0 until
  // JS arrives. Cards mounted later (another page of results, a client-side
  // visit) still rise in, unless the visitor asked for reduced motion (G2-104).
  // Decided once, at mount: the store reads "hydrating" in the hydration pass.
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [animateIn] = useState(() => hydrated && !prefersReducedMotion());
  const fadeIn = animateIn ? FADE_IN : {};

  const swatches  = product.variants;
  const hasSwatches = !!swatches?.length;

  const colorCount = hasSwatches
    ? 1 + (swatches?.filter(s => s.id !== product.id).length ?? 0)
    : 0;

  // Phones: what else there is to choose, on a line under the price (CEO,
  // 2026-10-08). Colours count the way the product page offers them — linked
  // variants when there are several, otherwise the item's own colour list.
  const phoneColorCount = colorCount > 1
    ? colorCount
    : new Set((product.colors ?? []).map(c => c.trim().toLowerCase()).filter(Boolean)).size;
  const phoneMeta = [
    phoneColorCount > 1 && t.colors(phoneColorCount),
    product.retailers.length > 1 && storeCountText(product.retailers.length, locale),
  ].filter(Boolean).join(" · ");

  // The price every page shows for this piece (lib/price, G2-82): its stores'
  // own prices. A colour variant is another row whose stores the card does not
  // carry, so it keeps that row's catalogue price (docs/wiki/known-issues.md).
  const range = activeVariant && activeVariant.id !== product.id
    ? {
        min: piecePrice(product, activeVariant, toUsd),
        max: { amount: displayPriceMax, currency: product.currency },
      }
    : itemPriceRange(product, toUsd);
  // A piece with no real price says so instead of "$0" (G2-98).
  const priceText = hasPrice(range.min)
    ? priceRangeText(
        formatPrice(range.min.amount, range.min.currency),
        formatPrice(range.max.amount, range.max.currency),
      )
    : t.noPrice;

  if (size) {
    const small = size === "small";
    return (
      <m.div
        className="group relative flex flex-col"
        {...fadeIn}
        onMouseEnter={hoverStart}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Photo first and big: no frame, no shadow, the photo's own backdrop
            (white when unmeasured), corners on the site's scale. The small view
            names the piece for screen readers only. */}
        <Link
          href={linkHref}
          aria-label={small ? [brand, displayName, priceText].filter(Boolean).join(", ") : undefined}
          className="block"
        >
          <div
            className={`relative bg-white overflow-hidden aspect-[4/5] ${small ? "rounded-lg md:rounded-xl" : "rounded-xl md:rounded-2xl"}`}
            style={photoBackdrop(shown.bgColor)}
          >
            <div
              className="absolute inset-0 flex"
              style={{
                width: `${allImages.length * 100}%`,
                transform: `translateX(-${(activeIdx * 100) / allImages.length}%)`,
                transition: `transform ${CYCLE_SLIDE_MS}ms cubic-bezier(0.4,0,0.2,1)`,
              }}
            >
              {shownSlides.map((src, i) => (
                <div
                  key={i}
                  className="card-zoom-layer relative overflow-hidden"
                  style={{ width: `${100 / allImages.length}%`, flexShrink: 0 }}
                >
                  <CroppedImage
                    src={src}
                    alt={photoAlt}
                    cropData={activeVariant ? undefined : product.cropData}
                    priority={priority && i === 0}
                    sizes={small
                      ? "(max-width: 767px) 33vw, (max-width: 1023px) 20vw, 200px"
                      : "(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 340px"}
                  />
                </div>
              ))}
            </div>

            {!small && loadRest && (
              <div className="hidden md:contents">
                <ImageCycleDots count={allImages.length} activeIdx={activeIdx} hidden={!revealed} />
              </div>
            )}

            {product.isNew && !small && (
              <span className="absolute top-2.5 left-2.5 md:top-3 md:left-3 z-10 rounded-full bg-white/80 text-black text-[10px] md:text-[11px] font-semibold px-2 py-[3px] md:px-2.5">
                {t.isNew}
              </span>
            )}
          </div>
        </Link>

        {/* Heart: always on show, a light circle on the photo inside a 44px
            target (docs/wiki/design-system.md §12.6). */}
        <button
          onClick={handleLike}
          aria-label={t.likeItem(isLoggedIn, liked)}
          aria-pressed={isLoggedIn ? liked : undefined}
          className={`absolute z-20 w-11 h-11 flex items-center justify-center active:scale-[0.97] transition-transform duration-200 ${small ? "top-0 right-0" : "top-0.5 right-0.5 md:top-1.5 md:right-1.5"}`}
        >
          <span className={`rounded-full bg-white/85 text-black flex items-center justify-center transition-colors duration-200 hover:bg-white ${small ? "w-7 h-7 md:w-8 md:h-8" : "w-8 h-8 md:w-9 md:h-9"}`}>
            <svg width={small ? 13 : 15} height={small ? 13 : 15} viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                fill={liked ? "currentColor" : "none"}
              />
            </svg>
          </span>
        </button>

        {!small && (
          <Link href={linkHref} className="block px-0.5 pt-2.5 md:pt-3">
            {showBrand && brand && (
              <h3 translate="no" className="text-[13px] md:text-[14px] font-semibold text-[var(--foreground)] truncate leading-snug">
                {brand}
              </h3>
            )}
            <p translate="no" className="text-[13px] md:text-[14px] text-[var(--foreground-muted)] line-clamp-2 leading-snug">
              {displayName}
            </p>
            <p className="mt-1 md:mt-1.5 text-[13px] md:text-[14px] font-medium text-[var(--foreground)] truncate">
              {priceText}
            </p>
            {phoneMeta && (
              <p className="mt-0.5 text-[12px] text-[var(--foreground-muted)] truncate">{phoneMeta}</p>
            )}
          </Link>
        )}
      </m.div>
    );
  }

  return (
    <m.div
      className={`group ${css.card}`}
      {...fadeIn}
      onFocus={focusStart}
      onMouseEnter={hoverStart}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link href={linkHref} className="block">
        {/* Image. The box is padded with the photo's own backdrop where one was
            measured — a colour variant carries its own, since it is a separate
            product row that may have been shot on a different wall. Unmeasured
            photos keep `bg-white`. */}
        <div
          className={css.photo}
          style={photoBackdrop(shown.bgColor)}
        >
          {/* Until the cycle can start, the one slide simply fills the box:
              the same place and size the first of n slides has in a strip
              n boxes wide, without the inline styles. */}
          <div
            className="absolute inset-0 flex"
            style={loadRest ? {
              width: `${allImages.length * 100}%`,
              transform: `translateX(-${(activeIdx * 100) / allImages.length}%)`,
              transition: `transform ${CYCLE_SLIDE_MS}ms cubic-bezier(0.4,0,0.2,1)`,
            } : undefined}
          >
            {shownSlides.map((src, i) => (
              <div
                key={i}
                className={`card-zoom-layer relative overflow-hidden shrink-0${loadRest ? "" : " w-full"}`}
                style={loadRest ? { width: `${100 / allImages.length}%` } : undefined}
              >
                <CroppedImage
                  src={src}
                  alt={photoAlt}
                  cropData={activeVariant ? undefined : product.cropData}
                  priority={priority && i === 0}
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  widths={CARD_WIDTHS}
                />
              </div>
            ))}
          </div>

          {/* The pips follow a hover cycle, which a phone never starts. */}
          {loadRest && (
            <div className="hidden md:contents">
              <ImageCycleDots count={allImages.length} activeIdx={activeIdx} hidden={!revealed} />
            </div>
          )}

          {/* Below md the badge is a light pill (globals.css, .pc-badge-text). */}
          {product.isNew && (
            <div className={css.badge}>
              <span className={css.badgeText}>{t.isNew}</span>
            </div>
          )}

          {/* Desktop hover strip. Phones show the store count under the price. */}
          {loadRest && product.retailers.length > 1 && (
            <div className={`absolute bottom-0 left-0 right-0 hidden md:block md:opacity-0 transition-opacity duration-300 z-10${onHover}`}>
              <div className="bg-[var(--bg-overlay-95)] backdrop-blur-sm px-3 py-2 rounded-b-xl">
                <p className="text-[9px] tracking-[0.12em] uppercase text-[var(--foreground-muted)]">
                  {t.stores(product.retailers.length)}
                </p>
              </div>
            </div>
          )}
        </div>
      </Link>

      {/* Cart button — desktop only: on a phone a piece goes into the bag from
          its own page (docs/wiki/design-system.md §12.5). */}
      {loadRest && <button
        onClick={handleAddToCart}
        aria-label={t.bag(inCart)}
        className={`absolute ${product.isNew ? "top-11" : "top-3"} left-3 z-20 hidden md:flex md:w-7 md:h-7 items-center justify-center bg-black/80 backdrop-blur-sm rounded-full transition-opacity duration-200 md:opacity-0${onHover}`}
      >
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="text-white">
          <path d="M1 1h2l1.5 7.5" />
          <path d="M4.5 8.5h8l1.5-5.5H4z" fill={inCart ? "currentColor" : "none"} />
          <circle cx="6.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="11.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      </button>}

      {/* Like button. Below md: a 44px target around a small light circle
          (docs/wiki/design-system.md §12.6); the circle's box dissolves on desktop. */}
      <button
        onClick={handleLike}
        aria-label={t.likeItem(isLoggedIn, liked)}
        className={`${css.like} md:opacity-0 md:group-hover:opacity-100`}
      >
        <span className={css.likeCircle}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="md:hidden text-black" aria-hidden="true">
            <path
              d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              fill={liked ? "currentColor" : "none"}
            />
          </svg>
          {loadRest && <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className="hidden md:block text-white">
            <path
              d="M8 13.5C8 13.5 2 9.5 2 5.5C2 3.567 3.567 2 5.5 2C6.695 2 7.739 2.6 8.368 3.531C8.997 2.6 10.041 2 11.236 2C13.169 2 14.736 3.567 14.736 5.5C14.736 9.5 8 13.5 8 13.5Z"
              stroke="currentColor"
              strokeWidth="1.3"
              fill={liked ? "currentColor" : "none"}
            />
          </svg>}
        </span>
      </button>

      {/* Info */}
      <Link href={linkHref} className={css.info}>
        {showBrand && brand && (
          <h3 translate="no" className={css.brand}>
            {brand}
          </h3>
        )}
        <p translate="no" className={css.name}>
          {displayName}
        </p>
        <div className={css.priceRow}>
          <p className={css.price}>
            {priceText}
          </p>
          {colorCount > 1 && (
            <>
              <span className="hidden md:inline text-[var(--foreground-subtle)] text-[12px] leading-none">·</span>
              <span className="hidden md:inline text-[12px] text-[var(--foreground-subtle)]">
                {t.colors(colorCount)}
              </span>
            </>
          )}
        </div>
        {phoneMeta && (
          <p className={css.meta}>{phoneMeta}</p>
        )}
      </Link>
    </m.div>
  );
}

/** The card's entrance, for cards mounted after the page was already running. */
const FADE_IN = {
  initial: { opacity: 0, y: 16, filter: "blur(8px)" },
  whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
  viewport: { once: true, margin: "-40px" },
  transition: { type: "spring" as const, bounce: 0.2, duration: 0.8 },
};

const subscribeNever = () => () => {};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * The widths a card photo's srcset offers (G2-143). With the card's `sizes`
 * (half the screen on a phone, a quarter from 1024px) a browser needs at most
 * ~650px on a phone and ~1300px on a 2560px screen at 2×; 2048 and 3840 were
 * never picked, and the steps between are wide enough. The four of
 * next/image's ten left out were ~700 bytes of HTML a card.
 */
const CARD_WIDTHS = [256, 384, 640, 750, 1080, 1920] as const;

function CroppedImage({
  src,
  alt,
  cropData,
  sizes,
  priority = false,
  widths,
}: {
  src: string;
  alt: string;
  cropData?: CropData;
  sizes?: string;
  priority?: boolean;
  /** A short srcset for an uncropped photo; a crop zooms in and keeps them all. */
  widths?: readonly number[];
}) {
  if (!cropData) {
    return <ProductImage src={src} alt={alt} fill className="object-contain" sizes={sizes} preload={priority} widths={widths} />;
  }

  // cropData zooms into a fraction of the image (e.g. width=0.3 → 3.3× zoom).
  // Scale the sizes hint so Next.js fetches a high-enough resolution image
  // instead of upscaling a small one, which causes pixelation.
  const scale = Math.max(1 / cropData.width, 1 / cropData.height);
  const scaledSizes = sizes
    ? sizes.replace(/(\d+)vw/g, (_, n) => `${Math.min(Math.round(Number(n) * scale), 100)}vw`)
    : "100vw";

  return (
    <div
      style={{
        position: "absolute",
        width: `${(1 / cropData.width) * 100}%`,
        height: `${(1 / cropData.height) * 100}%`,
        left: `${(-cropData.x / cropData.width) * 100}%`,
        top: `${(-cropData.y / cropData.height) * 100}%`,
      }}
    >
      <ProductImage
        src={src}
        alt={alt}
        fill
        className="object-cover"
        sizes={scaledSizes}
        preload={priority}
        style={{ objectPosition: `${cropData.focalX * 100}% ${cropData.focalY * 100}%` }}
      />
    </div>
  );
}

// Memoised (G2-164): a grid re-renders several times while a page starts up —
// a measured header, the column count, a fetched category tree — and each
// pass re-rendered every card with the same props: 7 passes of 20 cards on
// /browse. A card still re-renders for its own state and the contexts it reads.
export default memo(ProductCard);
