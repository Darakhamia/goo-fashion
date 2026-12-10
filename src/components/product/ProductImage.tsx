"use client";

import Image, { type ImageProps } from "@/components/ui/Image";
import { useState } from "react";
import { shouldOptimizeImage, upscaleImageUrl } from "@/lib/image";

type ProductImageProps = Omit<ImageProps, "src" | "onError"> & { src: string };

/**
 * The tries a photo goes through, best first:
 *  0. the higher-resolution variant through the image optimizer;
 *  1. the exact stored URL through the optimizer (when 0 was a rewrite);
 *  2. the exact stored URL straight from its host, bypassing the optimizer —
 *     the optimizer answers 502 under a burst of large AVIFs (measured on
 *     /c/tops, 2026-12-10) while the file itself is fine;
 *  3. nothing loads: a placeholder from the design system's tokens, so the
 *     tile is never an empty white box.
 */
type Stage = 0 | 1 | 2 | 3;

/**
 * Product photo that requests a higher-resolution variant first and falls back
 * step by step (see `Stage`) to the exact stored URL, then to a placeholder.
 * A failed rewrite or a busy optimizer can therefore never leave a product with
 * a blank tile.
 */
export default function ProductImage({ src, ...rest }: ProductImageProps) {
  const upscaled = upscaleImageUrl(src);
  const [stage, setStage] = useState<Stage>(src ? 0 : 3);

  // Reset when the incoming src changes (variant/color switch), derived during
  // render per React's recommended pattern for prop-synced state.
  const [seenSrc, setSeenSrc] = useState(src);
  if (seenSrc !== src) {
    setSeenSrc(src);
    setStage(src ? 0 : 3);
  }

  if (stage === 3) {
    return (
      <span
        role="img"
        aria-label={rest.alt}
        className="absolute inset-0 flex items-center justify-center bg-[var(--surface)] text-[var(--foreground-subtle)]"
      >
        {/* A picture frame with a slash: "no photo", in the subtle text colour. */}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 16l5-5 4 4M14 13l2-2 5 5M3 3l18 18" />
        </svg>
      </span>
    );
  }

  const current = stage === 0 ? upscaled : src;
  const next = (): Stage => {
    if (stage === 0 && upscaled !== src) return 1;
    // Stage 2 is only a new try when the optimizer was in the way.
    if (stage < 2 && !rest.unoptimized && shouldOptimizeImage(src)) return 2;
    return 3;
  };

  return (
    // `alt` is required by ImageProps and always supplied via {...rest}.
    // eslint-disable-next-line jsx-a11y/alt-text
    <Image
      {...rest}
      key={`${stage}:${current}`}
      src={current}
      unoptimized={rest.unoptimized || stage === 2}
      // A preloaded photo is one the visitor sees first (the first row on
      // Browse): it also goes ahead of other images in the browser's queue.
      fetchPriority={rest.fetchPriority ?? (rest.preload ? "high" : undefined)}
      onError={() => setStage(next())}
    />
  );
}
