import NextImage, { getImageProps, type ImageProps } from "next/image";
import { shouldOptimizeImage } from "@/lib/image";

export type { ImageProps };

/**
 * Drop-in replacement for `next/image` that keeps partner-CDN photos out of the
 * Next.js image optimizer.
 *
 * Catalog photos live on the retailers' CDNs, and those CDNs answer the
 * optimizer's server-side fetch with 429 — the user then sees alt text instead
 * of clothes. Rendering them `unoptimized` hands the URL to the browser, which
 * is the client those CDNs actually serve. Our own images (Supabase Storage,
 * Replicate output, `/public`) still go through the optimizer as before.
 *
 * Every `<Image>` in `src/` imports this instead of `next/image`; the lint rule
 * in eslint.config.mjs is what keeps it that way.
 */
export default function Image({ src, unoptimized, referrerPolicy, ...rest }: ImageProps) {
  // A static import (`import hero from "./hero.png"`) is bundled by us and is
  // always safe to optimize; only string URLs need the host check.
  const foreign = typeof src === "string" && !shouldOptimizeImage(src);

  return (
    // `alt` is required by ImageProps and always supplied via {...rest}.
    <NextImage
      {...rest}
      src={src}
      // A caller asking for `unoptimized` (blob: previews) still gets it; a
      // caller passing `false` must not be able to push a partner URL back
      // through the optimizer, so the two reasons are OR-ed, never overridden.
      unoptimized={unoptimized || foreign}
      // Some retailer CDNs refuse hotlinked requests by Referer. Sending none
      // matches the request shape that measured 200 against Farfetch.
      referrerPolicy={referrerPolicy ?? (foreign ? "no-referrer" : undefined)}
    />
  );
}

/**
 * The attributes of an optimized `<img>` whose srcset lists only `widths`, for
 * a caller that renders the element itself; `undefined` when the photo is not
 * optimized (a partner CDN, or `unoptimized`) — then render `<Image>` as usual.
 *
 * `next/image` lists every configured width from the smallest the `sizes` can
 * use up to 3840, ten addresses of ~165 characters for a product card. A card
 * is never wider than 340px, so most of them can never be picked; on a landing
 * page of 96 cards they were a quarter of the HTML (G2-143). The widths kept
 * must be configured ones (`deviceSizes`/`imageSizes`) — the optimizer
 * refuses any other — so the addresses stay the ones `<Image>` writes.
 */
export function imageAttributes(
  props: ImageProps,
  widths: readonly number[],
): (ReturnType<typeof getImageProps>["props"] & { preload: boolean }) | undefined {
  const { src, unoptimized } = props;
  if (unoptimized || typeof src !== "string" || !shouldOptimizeImage(src)) return undefined;
  // next/image serves an SVG as it is, past the optimizer; so does `<Image>`.
  if (src.split("?", 1)[0].endsWith(".svg")) return undefined;
  const { props: img } = getImageProps({ ...props, loader: shortLoader });
  if (!img.srcSet) return undefined;
  const kept = img.srcSet.split(", ").filter((entry) => widths.includes(Number(entry.slice(entry.lastIndexOf(" ") + 1, -1))));
  if (!kept.length) return undefined;
  const largest = kept[kept.length - 1];
  // `fill` writes the same eight declarations on every photo; the classes say
  // the same in a quarter of the bytes.
  const fill = props.fill && !props.style;
  return {
    ...img,
    ...(fill && { style: undefined, className: `${img.className ?? ""} absolute inset-0 size-full text-transparent`.trim() }),
    srcSet: kept.join(", "),
    // Like `<Image>`: the largest listed width, for a browser without srcset.
    src: largest.slice(0, largest.lastIndexOf(" ")),
    preload: !!(props.preload || props.priority),
  };
}

/**
 * next/image's own address for a width, with the photo's address escaped only
 * where a query needs it: `:` and `/` may stand as they are, and the optimizer
 * reads the same `url` either way, so it serves its cached copy. Percent-
 * escaping them cost 22 characters per address, seven addresses a card.
 */
function shortLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  const url = src.replace(/[^A-Za-z0-9\-._~:/]/g, (c) => encodeURIComponent(c));
  return `/_next/image?url=${url}&w=${width}&q=${quality ?? 75}`;
}
