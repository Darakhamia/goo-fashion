"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { displayProductName } from "@/lib/product-name";
import { track } from "@/lib/analytics/track";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";

/** What the bag says aloud when something goes in (G2-137). */
const ADDED = defineDict({
  en: {
    one: (name: string) => `Added to bag: ${name}`,
    many: (n: number) => `Added to bag: ${n} pieces`,
  },
  uk: {
    one: (name: string) => `Додано в кошик: ${name}`,
    many: (n: number) => `Додано в кошик: ${n} ${pluralUk(n, "річ", "речі", "речей")}`,
  },
});

/** One place a piece can be bought, as the cart keeps it. */
export interface CartRetailer {
  name: string;
  url: string;
  price?: number;
  currency?: string;
  isOfficial?: boolean;
}

export interface CartItem {
  id: string;
  name: string;
  brand: string;
  imageUrl: string;
  price: number;
  currency?: string;
  /** The store opened by default. Kept for carts saved before `retailers` existed. */
  retailerUrl: string | null;
  /** Every store carrying the piece, so the row can offer a choice. */
  retailers?: CartRetailer[];
  /** The piece's colour, so two colours of one model can be told apart in the bag. Missing in older carts. */
  color?: string;
}

interface CartContextValue {
  cartItems: CartItem[];
  /** False until the stored cart has been read, so a page can wait instead of flashing "empty". */
  hydrated: boolean;
  addToCart: (item: CartItem) => void;
  addManyToCart: (items: CartItem[]) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  isInCart: (id: string) => boolean;
}

const CartContext = createContext<CartContextValue>({
  cartItems: [],
  hydrated: false,
  addToCart: () => {},
  addManyToCart: () => {},
  removeFromCart: () => {},
  clearCart: () => {},
  isInCart: () => false,
});

const STORAGE_KEY = "goo-cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const said = useDict(ADDED);
  // A screen reader hears an addition only through a live region: the buttons
  // just change their words. Each message is a new node (the counter is its
  // key), so adding a second piece with the same name is still spoken.
  const [news, setNews] = useState<{ n: number; text: string } | null>(null);
  const announce = (text: string) => setNews((prev) => ({ n: (prev?.n ?? 0) + 1, text }));

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        // A bag saved before G2-93 holds the store's raw names; tidy them the
        // way the card does (brand repeat, capitals). Newer rows are already tidy.
        const items = (JSON.parse(stored) as CartItem[]).map((item) => ({
          ...item,
          name: displayProductName({ name: item.name ?? "", brand: item.brand, colors: item.color ? [item.color] : [] }),
        }));
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCartItems(items);
      }
    } catch {}
    // Set in the same effect as the read, so a consumer never sees a rendered
    // frame where the cart is both "hydrated" and still empty.
    setHydrated(true);
  }, []);

  const persist = (items: CartItem[]) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch {}
  };

  const addToCart = (item: CartItem) => {
    if (!cartItems.some(x => x.id === item.id)) {
      track("add_to_cart", { targetId: item.id });
      announce(said.one(item.name));
    }
    setCartItems(prev => {
      if (prev.some(x => x.id === item.id)) return prev;
      const next = [...prev, item];
      persist(next);
      return next;
    });
  };

  const addManyToCart = (items: CartItem[]) => {
    const added = items.filter(i => !cartItems.some(x => x.id === i.id)).map(i => i.id);
    // One press, one event: a whole look's pieces go in together.
    if (added.length) {
      track("add_to_cart", { productIds: added, count: added.length });
      const only = added.length === 1 ? items.find(i => i.id === added[0]) : undefined;
      announce(only ? said.one(only.name) : said.many(added.length));
    }
    setCartItems(prev => {
      const existingIds = new Set(prev.map(x => x.id));
      const newItems = items.filter(i => !existingIds.has(i.id));
      if (newItems.length === 0) return prev;
      const next = [...prev, ...newItems];
      persist(next);
      return next;
    });
  };

  const removeFromCart = (id: string) => {
    setCartItems(prev => {
      const next = prev.filter(x => x.id !== id);
      persist(next);
      return next;
    });
  };

  const clearCart = () => {
    setCartItems([]);
    persist([]);
  };

  return (
    <CartContext.Provider value={{
      cartItems,
      hydrated,
      addToCart,
      addManyToCart,
      removeFromCart,
      clearCart,
      isInCart: (id) => cartItems.some(x => x.id === id),
    }}>
      {children}
      <div role="status" aria-live="polite" className="sr-only">
        {news && <span key={news.n}>{news.text}</span>}
      </div>
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
