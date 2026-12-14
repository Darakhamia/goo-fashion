"use client";

import Link from "next/link";
import { memo } from "react";
import Image from "@/components/ui/Image";
import { m } from "framer-motion";
import { useMoneyText } from "@/components/ui/MoneyText";
import { useOutfitTotalText } from "./OutfitTotal";
import { Outfit } from "@/lib/types";
import { useLikes } from "@/lib/context/likes-context";
import { useAuth } from "@/lib/context/auth-context";
import OutfitCollage from "./OutfitCollage";
import { outfitDisplayName } from "@/lib/seo";
import { outfitKind } from "@/lib/outfit-kind";
import { useDict } from "@/lib/context/locale-context";
import { SHOP } from "@/lib/i18n/shop";

interface OutfitCardProps {
  outfit: Outfit;
  /** The Browse look (G2-21), the same as the piece card's (G2-20): photo 4:5
   *  with no frame, a "Look · N pieces" pill, the heart always on show; "small"
   *  keeps the photo, the kind mark and the heart. Without it — the older card
   *  other pages still use. */
  size?: "large" | "small";
  /** The first row on screen (G2-121): the photo loads at once, with high
   *  priority, instead of lazily — one of them is the page's LCP. */
  priority?: boolean;
}

function PeopleIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="6" cy="5" r="2.5" />
      <path d="M1 14c0-2.761 2.239-5 5-5s5 2.239 5 5" strokeLinecap="round" />
      <circle cx="12" cy="5.5" r="2" />
      <path d="M14.5 14c0-2.209-1.119-4-3.5-4.3" strokeLinecap="round" />
    </svg>
  );
}

/** The AI's mark: a four-point spark, as on the studio's "Generate with AI". */
function SparkIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 1.5 9.4 6.6 14.5 8 9.4 9.4 8 14.5 6.6 9.4 1.5 8 6.6 6.6Z" />
    </svg>
  );
}

function OutfitCard({ outfit, size, priority = false }: OutfitCardProps) {
  // Eager + <link rel="preload"> (Next 16 `preload`) and fetchpriority="high".
  const eager = priority ? { preload: true, fetchPriority: "high" as const } : {};
  const kind = outfitKind(outfit);
  const t = useDict(SHOP);
  // Who put it together, as the site reads it (lib/outfit-kind).
  const kindLabel = kind === "ai" ? t.aiGenerated : t.community;
  const { isOutfitLiked, toggleOutfitLike } = useLikes();
  const { isLoggedIn, signUp } = useAuth();
  const liked = isOutfitLiked(outfit.id);
  const pieceCount = outfit.items.length;
  // The name as the studio has it (lib/seo). A price typed into the name reads
  // in the shopper's currency (MoneyText).
  const toReader = useMoneyText();
  const displayName = toReader(outfitDisplayName(outfit));

  const handleLike = () => {
    if (!isLoggedIn) { signUp("save-outfit"); return; }
    toggleOutfitLike(outfit.id);
  };

  // The same total as the outfit page: the sum of the piece rows (G2-82); one
  // price when both ends print the same, not "$2,854–$2,854".
  const priceText = useOutfitTotalText(outfit.items, outfit.totalPriceMin, outfit.totalPriceMax).text;

  if (size) {
    const small = size === "small";
    const pieces = t.pieces(pieceCount);
    const sizes = small
      ? "(max-width: 767px) 33vw, (max-width: 1023px) 20vw, 200px"
      : "(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 340px";
    return (
      <m.div
        className="group relative flex flex-col"
        initial={{ opacity: 0, y: 16, filter: "blur(8px)" }}
        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ type: "spring", bounce: 0.2, duration: 0.8 }}
      >
        <Link
          href={`/outfit/${outfit.id}`}
          aria-label={small ? `${displayName}, ${pieces}, ${priceText}` : undefined}
          className="block"
        >
          <div className={`img-zoom relative bg-white overflow-hidden aspect-[4/5] ${small ? "rounded-lg md:rounded-xl" : "rounded-xl md:rounded-2xl"}`}>
            {outfit.imageUrl ? (
              <Image src={outfit.imageUrl} alt={displayName} fill className="object-cover" sizes={sizes} {...eager} />
            ) : (
              <OutfitCollage outfit={outfit} sizes={sizes} priority={priority} />
            )}

            {/* Who put it together (lib/outfit-kind), on every card. Large: the
                pill «Look · N pieces» with the kind's icon (Давид 06.12); small:
                the icon alone. Light, like every control on the photo. */}
            <span
              data-outfit-kind={kind}
              title={kindLabel}
              className={`absolute z-10 inline-flex items-center rounded-full bg-white/85 text-black ${
                small
                  ? "top-1.5 left-1.5 w-7 h-7 justify-center"
                  : "top-2.5 left-2.5 md:top-3 md:left-3 h-7 gap-1.5 pl-2 pr-2.5 text-[11px] md:text-[12px] font-semibold whitespace-nowrap"
              }`}
            >
              {kind === "ai" ? <SparkIcon /> : <PeopleIcon />}
              <span className={small ? "sr-only" : ""}>
                {small ? kindLabel : <>{t.look} · {pieces}<span className="sr-only">, {kindLabel}</span></>}
              </span>
            </span>
          </div>
        </Link>

        {/* Heart: always on show, a light circle inside a 44px target, as on the piece card. */}
        <button
          onClick={handleLike}
          aria-label={t.likeOutfit(isLoggedIn, liked)}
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
          <Link href={`/outfit/${outfit.id}`} className="block px-0.5 pt-2.5 md:pt-3">
            <h3 translate="no" className="text-[13px] md:text-[14px] text-[var(--foreground)] line-clamp-2 leading-snug">
              {displayName}
            </h3>
            <p className="mt-1 md:mt-1.5 text-[13px] md:text-[14px] font-medium text-[var(--foreground)] truncate">
              {priceText}
            </p>
          </Link>
        )}
      </m.div>
    );
  }

  return (
    <m.div
      className="group relative flex flex-col overflow-hidden rounded-2xl md:border md:border-[var(--border)] bg-[var(--surface)] max-md:h-full"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <Link href={`/outfit/${outfit.id}`} className="block relative">
        <div className="img-zoom relative bg-[var(--surface)] overflow-hidden aspect-[3/4]">
          {outfit.imageUrl ? (
            <div className="absolute inset-0">
              <Image
                src={outfit.imageUrl}
                alt={displayName}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                {...eager}
              />
            </div>
          ) : (
            <OutfitCollage
              outfit={outfit}
              priority={priority}
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
            />
          )}

          {/* Who put it together — a person or the AI (lib/outfit-kind); every
              outfit has one. A perfect circle that expands to a pill on hover.
              Below md it is light, like every control on the photo
              (docs/wiki/design-system.md §12.6). It used to show for `source = community`
              only, which left the AI's outfits and older ones unmarked. */}
          <div className="absolute top-2.5 left-2.5 md:top-3 md:left-3 z-10">
            <div
              data-outfit-kind={kind}
              title={kindLabel}
              className="group/cm inline-flex items-center md:border md:border-[var(--border-strong)] bg-white/80 text-black md:bg-[var(--bg-overlay-90)] md:text-[var(--foreground)] backdrop-blur-sm rounded-full overflow-hidden h-7"
            >
              <span className="w-7 h-7 flex items-center justify-center flex-shrink-0">
                {kind === "ai" ? <SparkIcon /> : <PeopleIcon />}
              </span>
              <span className="max-w-0 overflow-hidden group-hover/cm:max-w-[110px] transition-[max-width] duration-300 ease-out">
                <span className="pr-2.5 text-[9px] tracking-[0.14em] uppercase font-bold whitespace-nowrap">
                  {kindLabel}
                </span>
              </span>
            </div>
          </div>

          <div className="absolute inset-0 bg-transparent group-hover:bg-[var(--fg-overlay-08)] transition-colors duration-500 z-10" />
        </div>
      </Link>

      {/* Like button. Below md: a 44px target around a small light circle, as on
          the product card (docs/wiki/design-system.md §12.6); the circle's box dissolves on desktop. */}
      <button
        onClick={handleLike}
        aria-label={t.likeOutfit(isLoggedIn, liked)}
        className="absolute top-0.5 right-0.5 md:top-3 md:right-3 z-20 w-11 h-11 md:w-8 md:h-8 flex items-center justify-center md:bg-[var(--bg-overlay-90)] md:hover:bg-[var(--background)] md:backdrop-blur-sm md:rounded-full transition-[opacity,scale,background-color] duration-200 md:opacity-0 md:group-hover:opacity-100 md:hover:scale-110 active:scale-[0.97]"
      >
        <span className="w-7 h-7 rounded-full bg-white/80 flex items-center justify-center md:contents">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="md:hidden text-black" aria-hidden="true">
            <path
              d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              fill={liked ? "currentColor" : "none"}
            />
          </svg>
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className="hidden md:block">
            <path
              d="M8 13.5C8 13.5 2 9.5 2 5.5C2 3.567 3.567 2 5.5 2C6.695 2 7.739 2.6 8.368 3.531C8.997 2.6 10.041 2 11.236 2C13.169 2 14.736 3.567 14.736 5.5C14.736 9.5 8 13.5 8 13.5Z"
              stroke="currentColor"
              strokeWidth="1.3"
              fill={liked ? "currentColor" : "none"}
              className="text-[var(--foreground)]"
            />
          </svg>
        </span>
      </button>

      {/* Info. Phones put the piece count beside the price, as on the product card. */}
      <Link href={`/outfit/${outfit.id}`} className="block px-3 pt-2.5 pb-3 md:px-5 md:pt-4 md:pb-5">
        <h3 translate="no" className="text-[13px] md:text-[15px] font-semibold text-[var(--foreground)] truncate leading-snug">
          {displayName}
        </h3>
        <p className="mt-1.5 md:mt-1 flex max-md:flex-wrap items-baseline justify-between gap-x-1.5 max-md:gap-y-0.5 md:block text-[13px] font-medium md:font-normal text-[var(--foreground)] md:text-[var(--foreground-muted)]">
          <span className="max-md:min-w-0 max-md:truncate">
            {priceText}
          </span>
          <span className="md:hidden shrink-0 text-[11px] font-normal text-[var(--foreground-muted)]">
            {t.pieces(pieceCount)}
          </span>
        </p>
      </Link>
    </m.div>
  );
}

// Memoised, like ProductCard (G2-164): the grid around it re-renders while the
// page starts up, with the same outfit each time.
export default memo(OutfitCard);
