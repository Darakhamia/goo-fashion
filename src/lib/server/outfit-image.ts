/**
 * The picture of an outfit: its pieces' photos as references, a prompt from
 * the studio's templates, Google's nano-banana on Replicate, and the result
 * copied into our own Storage so it does not expire with Replicate's link.
 *
 * Two callers: the builder and My looks through /api/generate-outfit (a
 * shopper's look), and the AI outfit generator in the studio
 * (lib/server/ai-outfits), which pictures the outfits it puts together. The
 * route only checks the shopper's plan and the request; everything that
 * makes the picture is here, so both get the same one.
 */
import Replicate from "replicate";
import { isSupabaseConfigured } from "@/lib/supabase";
import { uploadGeneratedImage } from "@/lib/storage";
import { getPrompt } from "@/lib/server/get-prompt";
import { isBlockedResolvedHost, validateTargetUrl } from "@/lib/server/parser/fetch";
import {
  DEFAULT_IMAGE_FIDELITY,
  DEFAULT_IMAGE_MANNEQUIN,
  DEFAULT_IMAGE_FLATLAY,
  DEFAULT_IMAGE_TRYON,
} from "@/lib/server/prompt-defaults";

export type ImageStyle = "mannequin" | "flatlay" | "tryon";

export interface SlotProduct {
  slot: string;
  name: string;
  brand: string;
  category: string;
  material?: string;
  colors?: string[];
  colorName?: string;
  styleKeywords?: string[];
  imageUrl?: string;
}

/**
 * The model that draws the outfit (G2-78). `OUTFIT_IMAGE_MODEL` overrides it:
 * to go back to the previous version, set it to `google/nano-banana-2` in
 * Coolify and restart. Both take the same inputs.
 */
export const DEFAULT_IMAGE_MODEL = "google/nano-banana-3";
export const IMAGE_MODEL = (process.env.OUTFIT_IMAGE_MODEL?.trim() ||
  DEFAULT_IMAGE_MODEL) as `${string}/${string}`;

/**
 * nano-banana-3 thinks at `high` unless told otherwise, which is slower and
 * dearer. `minimal` is enough for an outfit picture. Older versions do not
 * know the input, so it is sent only to version 3.
 */
const THINKING_INPUT = IMAGE_MODEL.startsWith("google/nano-banana-3")
  ? { thinking_level: "minimal" }
  : {};

// Browser-like headers to bypass hotlink protection on merchant sites
function browserHeaders(url: string): Record<string, string> {
  let referer = "";
  try {
    referer = new URL(url).origin + "/";
  } catch {
    /* ignore */
  }
  return {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    ...(referer && { Referer: referer }),
  };
}

// Hops followed before a reference is given up on. Each one is re-checked.
const MAX_REDIRECTS = 3;

/**
 * Our own Storage bucket. Product photos are mirrored there, and in local
 * development Supabase lives on localhost — which the private-host check below
 * would otherwise refuse. Public objects only: nothing else on that host is
 * something this route should read.
 */
function isOwnStoragePublicUrl(url: string): boolean {
  const base = process.env.SUPABASE_URL;
  if (!base) return false;
  try {
    const u = new URL(url);
    return (
      (u.protocol === "https:" || u.protocol === "http:") &&
      u.host === new URL(base).host &&
      u.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

/**
 * Reference URLs arrive in the request body, so the server must not fetch them
 * blindly: a loopback, private or cloud-metadata address would turn this route
 * into a proxy into our own network. Same rule as the parser's direct mode,
 * and the name is resolved too — "169.254.169.254.nip.io" is spelt like a
 * public host and dials the metadata address.
 */
async function isFetchableUrl(url: string): Promise<boolean> {
  if (isOwnStoragePublicUrl(url)) return true;
  const valid = validateTargetUrl(url);
  if ("error" in valid) return false;
  return !(await isBlockedResolvedHost(valid.url.hostname));
}

/**
 * fetch() that follows redirects itself, so every hop passes the same check —
 * otherwise a public URL answering "302 → http://169.254.169.254/" walks
 * straight past the check on the first address. Null when a hop is refused or
 * there are too many of them.
 */
async function fetchCheckingRedirects(
  url: string,
  init: { signal: AbortSignal; headers: Record<string, string> }
): Promise<Response | null> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!(await isFetchableUrl(current))) return null;
    const res = await fetch(current, { ...init, redirect: "manual" });
    const location =
      res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!location) return res;
    res.body?.cancel().catch(() => undefined); // free the socket of the hop left behind
    current = new URL(location, current).toString();
  }
  return null;
}

async function fetchBuffer(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 10_000
): Promise<{ buf: Buffer; contentType: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchCheckingRedirects(url, { signal: controller.signal, headers });
    clearTimeout(timer);
    if (!res || !res.ok) return null;
    const contentType = res.headers.get("content-type") ?? "image/jpeg";
    if (!contentType.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 8 * 1024 * 1024) return null;
    return { buf, contentType };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

// Fetch with browser headers, fall back to the images.weserv.nl proxy
async function fetchAsDataUri(
  url: string
): Promise<{ ok: true; dataUri: string } | { ok: false; url: string; reason: string }> {
  // 0. only public http(s) addresses — not even through the proxy below
  if (!(await isFetchableUrl(url))) {
    return { ok: false, url, reason: "not a public http(s) URL" };
  }

  // 1. direct with browser headers
  const direct = await fetchBuffer(url, browserHeaders(url));
  if (direct) {
    return {
      ok: true,
      dataUri: `data:${direct.contentType};base64,${direct.buf.toString("base64")}`,
    };
  }

  // 2. proxy via images.weserv.nl (strips protocol, handles hotlink-protected sources)
  try {
    const proxyUrl = `https://images.weserv.nl/?url=${encodeURIComponent(
      url.replace(/^https?:\/\//, "")
    )}`;
    const proxied = await fetchBuffer(proxyUrl, {
      "User-Agent": "goo-fashion/1.0",
      Accept: "image/*",
    });
    if (proxied) {
      return {
        ok: true,
        dataUri: `data:${proxied.contentType};base64,${proxied.buf.toString("base64")}`,
      };
    }
  } catch {
    /* fall through */
  }

  return { ok: false, url, reason: "all fetch attempts failed" };
}

function buildItemsList(pieces: SlotProduct[]): string {
  return pieces
    .map((p, i) => {
      const color = p.colorName ?? (p.colors?.length ? p.colors[0] : "");
      const colorStr = color ? `${color} ` : "";
      const material = p.material ? `, ${p.material}` : "";
      return `(${i + 1}) ${p.slot}: ${colorStr}${p.name} by ${p.brand}${material}`;
    })
    .join("; ");
}

export async function buildImagePrompt(pieces: SlotProduct[], style: ImageStyle): Promise<string> {
  const itemsList = buildItemsList(pieces);

  const [fidelity, mannequin, flatlay, tryon] = await Promise.all([
    getPrompt("prompt_image_fidelity", DEFAULT_IMAGE_FIDELITY),
    getPrompt("prompt_image_mannequin", DEFAULT_IMAGE_MANNEQUIN),
    getPrompt("prompt_image_flatlay", DEFAULT_IMAGE_FLATLAY),
    getPrompt("prompt_image_tryon", DEFAULT_IMAGE_TRYON),
  ]);

  const fill = (tpl: string) =>
    tpl.replace("{{items}}", itemsList).replace("{{fidelity}}", fidelity);

  if (style === "tryon")    return fill(tryon);
  if (style === "mannequin") return fill(mannequin);
  return fill(flatlay);
}

// Replicate v1 SDK returns a FileOutput (or array) with .url() method.
// Older models return string or string[]. Handle all shapes.
function extractUrl(item: unknown): string | undefined {
  if (!item) return undefined;
  if (typeof item === "string") return item;
  const maybe = item as { url?: unknown };
  if (typeof maybe.url === "function") {
    const v = (maybe.url as () => unknown)();
    if (typeof v === "string") return v;
    if (v && typeof (v as { toString?: () => string }).toString === "function") {
      return (v as { toString: () => string }).toString();
    }
  }
  if (typeof maybe.url === "string") return maybe.url;
  return undefined;
}

export type OutfitImageResult =
  | {
      ok: true;
      imageUrl: string;
      /**
       * False means the picture is Replicate's temporary copy and will stop
       * loading within the hour. Saving a look with one of these is what leaves
       * a card with a broken image days later.
       */
      persisted: boolean;
      prompt: string;
      referencesUsed: number;
      referencesFailed: number;
    }
  | {
      ok: false;
      error: string;
      /** What went wrong, for the page to say in the reader's language (G2-114). */
      code?: "no_image" | "timeout" | "failed";
      failedUrls: string[];
      debug?: Record<string, unknown>;
    };

/**
 * Longest wait for the model's picture. Past it the generation is stopped and
 * fails like any other, so a counted image is given back. It stays well under
 * the ten minutes a free first image is held (FREE_HOLD_MS in image-usage,
 * migration 048): a held free image is given back or finished before its hold
 * lapses, and cannot be used twice (G2-24).
 */
export const IMAGE_TIMEOUT_MS = 5 * 60_000;

/**
 * Draws one outfit. `owner` names the Storage folder the picture is kept in
 * (the shopper's id, or the admin's for a generated outfit). Never throws: a
 * failure comes back as `{ ok: false }` with the reason.
 */
export async function generateOutfitImage(opts: {
  apiToken: string;
  pieces: SlotProduct[];
  style: ImageStyle;
  owner: string;
  /** Try-on only: the person's photo as a data-URI; it goes first. */
  userPhotoDataUri?: string;
}): Promise<OutfitImageResult> {
  const { apiToken, pieces, style, owner, userPhotoDataUri } = opts;

  // Collect raw URLs (nano-banana-2 accepts up to 14 references; version 3's
  // page names no limit, so the same 14 are kept).
  // They come from the client, so fetchAsDataUri refuses any that is not a
  // public http(s) address.
  const rawUrls = pieces
    .map((p) => p.imageUrl)
    .filter((url): url is string => typeof url === "string" && !!url)
    .slice(0, userPhotoDataUri ? 13 : 14); // reserve one slot for the user photo

  // Fetch each image server-side and convert to base64 data-URIs.
  // This prevents Replicate from hitting merchant sites that block hotlinking.
  const fetched = await Promise.all(rawUrls.map(fetchAsDataUri));
  const clothingDataUris = fetched
    .filter((r): r is { ok: true; dataUri: string } => r.ok)
    .map((r) => r.dataUri);

  // User photo goes first so the model reads it as the "body reference"
  const imageInput = userPhotoDataUri ? [userPhotoDataUri, ...clothingDataUris] : clothingDataUris;
  const failedUrls = fetched
    .filter((r): r is { ok: false; url: string; reason: string } => !r.ok)
    .map((r) => r.url);

  if (failedUrls.length > 0) {
    console.warn("[outfit-image] failed to fetch reference images:", failedUrls);
  }

  const prompt = await buildImagePrompt(pieces, style);

  try {
    const replicate = new Replicate({ auth: apiToken });

    const output = await replicate.run(IMAGE_MODEL, {
      input: {
        prompt,
        ...(imageInput.length > 0 && { image_input: imageInput }),
        aspect_ratio: "1:1",
        resolution: "1K",
        output_format: "jpg",
        ...THINKING_INPUT,
      },
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });

    const imageUrl = Array.isArray(output) ? extractUrl(output[0]) : extractUrl(output);

    if (!imageUrl) {
      console.error(`[outfit-image] ${IMAGE_MODEL}: unexpected output shape:`, output);
      return {
        ok: false,
        error: "No image returned from Replicate.",
        code: "no_image",
        failedUrls,
        debug: {
          outputType: typeof output,
          isArray: Array.isArray(output),
          keys: output && typeof output === "object" ? Object.keys(output as object) : null,
        },
      };
    }

    // ── Persist to Supabase Storage so the URL doesn't expire after 1 h ──────
    //
    // The fallback below is the mechanism behind "all the outfit images
    // disappeared at once": Replicate's URL works for about an hour and then
    // stops, so a failed upload hands back a picture that looks fine, is saved,
    // and dies later that day — silently, because the only signal was a
    // console.warn on the server.
    //
    // It still falls back rather than failing the generation: a picture for an
    // hour beats no picture. But it now says so, so the caller can warn instead
    // of finding out tomorrow.
    let persistedUrl = imageUrl;
    let persisted = false;
    if (isSupabaseConfigured) {
      // One retry, because the usual cause is a transient blip rather than a
      // misconfiguration, and a second attempt costs a second.
      for (let attempt = 1; attempt <= 2 && !persisted; attempt++) {
        try {
          const imgResult = await fetchBuffer(imageUrl, {
            "User-Agent": "goo-fashion/1.0",
            Accept: "image/*",
          });
          if (imgResult) {
            persistedUrl = await uploadGeneratedImage(
              imgResult.buf,
              owner,
              "jpg",
              imgResult.contentType.startsWith("image/") ? imgResult.contentType : "image/jpeg"
            );
            persisted = true;
          }
        } catch (uploadErr) {
          console.warn(
            `[outfit-image] storage upload failed (attempt ${attempt}/2), ` +
            "the Replicate URL expires in about an hour:",
            uploadErr,
          );
        }
      }
    }

    return {
      ok: true,
      imageUrl: persistedUrl,
      persisted,
      prompt,
      referencesUsed: imageInput.length,
      referencesFailed: failedUrls.length,
    };
  } catch (err: unknown) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    const msg = timedOut
      ? "The picture took too long to draw. Try again."
      : err instanceof Error ? err.message : "Generation failed.";
    // Logged here; the reply used to carry the first characters of the
    // Replicate token, which no client should see.
    console.error("[outfit-image] generation failed:", msg);
    return { ok: false, error: msg, code: timedOut ? "timeout" : "failed", failedUrls };
  }
}
