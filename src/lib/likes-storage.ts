/**
 * Where likes are kept in this browser (G2-24).
 *
 * Two separate places, so that a guest never sees an account's likes and an
 * account never inherits another one's:
 *
 *   - the guest's likes — `goo-guest-likes`. Added to the account right after
 *     sign-in or sign-up (POST /api/user/likes `{ merge }`), then emptied.
 *   - an account's copy — `goo-likes:<userId>`, read only by that account when
 *     the server cannot be reached.
 *
 * Before this the two shared `goo-liked-outfits` / `goo-liked-products`: a
 * guest's likes never reached the account, and after sign-out the next guest
 * on a shared computer saw the last account's list. Those old keys hold either,
 * so they are dropped unread (`dropLegacyLikes`).
 *
 * Browser storage can be missing or throw (private window, blocked site data):
 * every read and write is wrapped, a failed read is an empty list.
 */

export interface StoredLikes {
  outfits: string[];
  products: string[];
}

export const EMPTY_LIKES: StoredLikes = { outfits: [], products: [] };

export const GUEST_LIKES_KEY = "goo-guest-likes";
export const accountLikesKey = (userId: string) => `goo-likes:${userId}`;
const LEGACY_KEYS = ["goo-liked-outfits", "goo-liked-products"];

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0) : [];
}

/** Parse a stored value; anything unexpected is an empty list. */
export function parseLikes(raw: string | null): StoredLikes {
  if (!raw) return EMPTY_LIKES;
  try {
    const v = JSON.parse(raw) as { outfits?: unknown; products?: unknown } | null;
    return { outfits: strings(v?.outfits), products: strings(v?.products) };
  } catch {
    return EMPTY_LIKES;
  }
}

export function hasLikes(l: StoredLikes): boolean {
  return l.outfits.length + l.products.length > 0;
}

export function readLikes(key: string): StoredLikes {
  try {
    return parseLikes(localStorage.getItem(key));
  } catch {
    return EMPTY_LIKES;
  }
}

export function writeLikes(key: string, likes: StoredLikes): void {
  try {
    localStorage.setItem(key, JSON.stringify(likes));
  } catch {
    /* no storage */
  }
}

export function clearLikes(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* no storage */
  }
}

export function dropLegacyLikes(): void {
  for (const k of LEGACY_KEYS) clearLikes(k);
}
