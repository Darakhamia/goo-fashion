"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useUser } from "@/components/auth/clerk-client";
import {
  GUEST_LIKES_KEY,
  accountLikesKey,
  clearLikes,
  dropLegacyLikes,
  hasLikes,
  readLikes,
  writeLikes,
  type StoredLikes,
} from "@/lib/likes-storage";
import { track } from "@/lib/analytics/track";

type WishlistCategory = "outfits" | "products";

interface LikesContextValue {
  likedOutfits: string[];
  likedProducts: string[];
  toggleOutfitLike: (id: string) => void;
  toggleProductLike: (id: string) => void;
  isOutfitLiked: (id: string) => boolean;
  isProductLiked: (id: string) => boolean;
  /** Liked outfits added since the user last opened their Outfits tab. */
  unseenOutfits: number;
  /** Liked pieces added since the user last opened their Pieces tab. */
  unseenProducts: number;
  /** Total unseen items — drives the profile / nav wishlist badge. */
  unseenCount: number;
  /** Mark one wishlist tab's items as seen — clears just that tab's badge. */
  markCategorySeen: (category: WishlistCategory) => void;
}

const LikesContext = createContext<LikesContextValue>({
  likedOutfits: [],
  likedProducts: [],
  toggleOutfitLike: () => {},
  toggleProductLike: () => {},
  isOutfitLiked: () => false,
  isProductLiked: () => false,
  unseenOutfits: 0,
  unseenProducts: 0,
  unseenCount: 0,
  markCategorySeen: () => {},
});

// Collision-free key prefixes for the "seen" set (an outfit id and a product
// id could otherwise overlap).
const PREFIX: Record<WishlistCategory, string> = { outfits: "o:", products: "p:" };

function keysFrom(outfits: string[], products: string[]): string[] {
  return [...outfits.map((o) => `${PREFIX.outfits}${o}`), ...products.map((p) => `${PREFIX.products}${p}`)];
}

export function LikesProvider({ children }: { children: React.ReactNode }) {
  const [likedOutfits, setLikedOutfits] = useState<string[]>([]);
  const [likedProducts, setLikedProducts] = useState<string[]>([]);
  // null until the seen-set has been loaded/initialised for the current user.
  // While null we report 0 unseen so the badge never flashes during load.
  const [seenKeys, setSeenKeys] = useState<string[] | null>(null);
  const { user, isLoaded } = useUser();
  const userId = user?.id ?? null;
  const prevUserIdRef = useRef<string | null>(null);

  // localStorage key is namespaced per user so one account's "new" badge
  // doesn't bleed into another on a shared browser.
  const seenStorageKey = (uid: string | null) => `goo-wishlist-seen:${uid ?? "guest"}`;

  // Establish the baseline of "already seen" items. The first time we ever see
  // a user we treat their existing wishlist as seen, so introducing this badge
  // (or simply loading a long-standing wishlist) doesn't light it up.
  const initSeen = (uid: string | null, outfits: string[], products: string[]) => {
    try {
      const raw = localStorage.getItem(seenStorageKey(uid));
      if (raw != null) {
        setSeenKeys(JSON.parse(raw));
      } else {
        const keys = keysFrom(outfits, products);
        localStorage.setItem(seenStorageKey(uid), JSON.stringify(keys));
        setSeenKeys(keys);
      }
    } catch {
      setSeenKeys([]);
    }
  };

  // Load likes. Signed in — from the account, after adding this browser's
  // guest likes to it (G2-24); offline, the account's own copy in this browser.
  // Signed out — only the guest's likes, never an account's (lib/likes-storage).
  useEffect(() => {
    if (!isLoaded) return;
    dropLegacyLikes();

    const show = (uid: string | null, l: StoredLikes) => {
      setLikedOutfits(l.outfits);
      setLikedProducts(l.products);
      initSeen(uid, l.outfits, l.products);
    };

    if (userId) {
      if (prevUserIdRef.current === userId) return;
      prevUserIdRef.current = userId;

      const guest = readLikes(GUEST_LIKES_KEY);
      const request = hasLikes(guest)
        ? fetch("/api/user/likes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ merge: guest }),
          })
        : fetch("/api/user/likes");
      request
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json();
        })
        .then((d) => {
          const l: StoredLikes = {
            outfits: Array.isArray(d.outfits) ? d.outfits : [],
            products: Array.isArray(d.products) ? d.products : [],
          };
          // The guest's likes are on the account now.
          if (hasLikes(guest)) clearLikes(GUEST_LIKES_KEY);
          writeLikes(accountLikesKey(userId), l);
          show(userId, l);
        })
        .catch(() => {
          // Offline: the account's copy, plus the guest's likes, which stay
          // in the browser to be merged next time.
          const own = readLikes(accountLikesKey(userId));
          show(userId, {
            outfits: [...new Set([...own.outfits, ...guest.outfits])],
            products: [...new Set([...own.products, ...guest.products])],
          });
        });
    } else {
      // Signed out (or never signed in): the account's list leaves the screen.
      prevUserIdRef.current = null;
      show(null, readLikes(GUEST_LIKES_KEY));
    }
    // initSeen is recreated each render but only reads stable refs/localStorage;
    // re-running this effect on every render is neither wanted nor needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, userId]);

  /** Keep the list in this browser: the account's copy, or the guest's likes. */
  const store = (next: StoredLikes) => writeLikes(userId ? accountLikesKey(userId) : GUEST_LIKES_KEY, next);

  // When an item leaves the wishlist we forget that we'd seen it, so re-adding
  // it later counts as new again.
  const forgetSeen = (key: string) => {
    setSeenKeys((prev) => {
      if (prev === null || !prev.includes(key)) return prev;
      const next = prev.filter((k) => k !== key);
      try { localStorage.setItem(seenStorageKey(userId), JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const toggleOutfitLike = (id: string) => {
    if (likedOutfits.includes(id)) forgetSeen(`${PREFIX.outfits}${id}`);
    track(likedOutfits.includes(id) ? "unlike_outfit" : "like_outfit", { targetId: id });
    setLikedOutfits((prev) => {
      const liked = !prev.includes(id);
      const next = liked ? [...prev, id] : prev.filter((x) => x !== id);
      store({ outfits: next, products: likedProducts });
      if (userId) {
        fetch("/api/user/likes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType: "outfit", entityId: id, liked }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const toggleProductLike = (id: string) => {
    if (likedProducts.includes(id)) forgetSeen(`${PREFIX.products}${id}`);
    track(likedProducts.includes(id) ? "unlike_product" : "like_product", { targetId: id });
    setLikedProducts((prev) => {
      const liked = !prev.includes(id);
      const next = liked ? [...prev, id] : prev.filter((x) => x !== id);
      store({ outfits: likedOutfits, products: next });
      if (userId) {
        fetch("/api/user/likes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType: "product", entityId: id, liked }),
        }).catch(() => {});
      }
      return next;
    });
  };

  // Marking is idempotent: when nothing new is added we return the previous
  // reference so React bails out — keeping the per-tab effect from looping.
  const markCategorySeen = useCallback((category: WishlistCategory) => {
    const ids = category === "outfits" ? likedOutfits : likedProducts;
    const additions = ids.map((id) => `${PREFIX[category]}${id}`);
    setSeenKeys((prev) => {
      const set = new Set(prev ?? []);
      let changed = false;
      for (const k of additions) if (!set.has(k)) { set.add(k); changed = true; }
      if (!changed && prev !== null) return prev;
      const next = Array.from(set);
      try { localStorage.setItem(seenStorageKey(userId), JSON.stringify(next)); } catch {}
      return next;
    });
  }, [likedOutfits, likedProducts, userId]);

  const countUnseen = (prefix: string, ids: string[]): number => {
    if (seenKeys === null) return 0;
    const seen = new Set(seenKeys);
    return ids.filter((id) => !seen.has(`${prefix}${id}`)).length;
  };

  const unseenOutfits = countUnseen(PREFIX.outfits, likedOutfits);
  const unseenProducts = countUnseen(PREFIX.products, likedProducts);
  const unseenCount = unseenOutfits + unseenProducts;

  return (
    <LikesContext.Provider
      value={{
        likedOutfits,
        likedProducts,
        toggleOutfitLike,
        toggleProductLike,
        isOutfitLiked: (id) => likedOutfits.includes(id),
        isProductLiked: (id) => likedProducts.includes(id),
        unseenOutfits,
        unseenProducts,
        unseenCount,
        markCategorySeen,
      }}
    >
      {children}
    </LikesContext.Provider>
  );
}

export const useLikes = () => useContext(LikesContext);
