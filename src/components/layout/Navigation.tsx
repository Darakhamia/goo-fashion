"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { useLikes } from "@/lib/context/likes-context";
import { useCart } from "@/lib/context/cart-context";
import { useCurrency, CURRENCIES } from "@/lib/context/currency-context";
import { SignedIn as ClerkSignedIn, SignedOut as ClerkSignedOut, useClerk, useUser } from "@clerk/nextjs";
import { useStylist } from "@/lib/context/stylist-context";
import { useTheme } from "@/lib/context/theme-context";
import { useScrollLock } from "@/lib/hooks/useScrollLock";
import { useOverlayPresence } from "@/lib/hooks/useOverlayPresence";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { BagCheckout, BagEmpty, BagRow, CartRow, CloseIcon, OpenAllPanel, useCartStores } from "@/components/cart/CartPanel";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";

// Clerk's own <SignedIn>/<SignedOut>, held back until hydration is over. The
// server never knows who is signed in and renders neither; when Clerk's script
// loads before React hydrates, Clerk's versions would answer on the first
// client render and the header no longer matches the server HTML (#418, G2-69).
function SignedIn({ children }: { children: React.ReactNode }) {
  return useHydrated() ? <ClerkSignedIn>{children}</ClerkSignedIn> : null;
}
function SignedOut({ children }: { children: React.ReactNode }) {
  return useHydrated() ? <ClerkSignedOut>{children}</ClerkSignedOut> : null;
}

/** The outline figure the profile button has always shown. */
function PersonIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2.5 14C2.5 11.515 5.015 9.5 8 9.5s5.5 2.015 5.5 4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The signed-in account's picture, filling the profile button.
 *
 * Clerk always hands back an `imageUrl` — an uploaded photo, the picture from
 * whichever account they signed in with, or one it generates from their
 * initials — so there is normally something to show.
 *
 * The outline icon stays as the fallback for the two moments there isn't:
 * before Clerk has loaded, and if the image fails to fetch. A button that goes
 * blank while waiting, or after a dead URL, would be worse than the icon it
 * replaced.
 */
function AccountAvatar() {
  const { user, isLoaded } = useUser();
  const hydrated = useHydrated();
  const [failed, setFailed] = useState(false);
  const src = hydrated && isLoaded && !failed ? user?.imageUrl : undefined;

  if (!src) return <PersonIcon />;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      onError={() => setFailed(true)}
      style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }}
    />
  );
}

/**
 * Inner pages get a back button in the phone header (docs/wiki/design-system.md §12.3):
 * the page it falls back to when there is no history to go back to.
 */
function backFallback(pathname: string): string | null {
  if (pathname.startsWith("/product/")) return "/browse";
  if (pathname.startsWith("/outfit/")) return "/browse";
  if (pathname.startsWith("/look/")) return "/saved";
  if (pathname.startsWith("/blog/")) return "/blog";
  if (pathname === "/subscribe") return "/plans";
  return null;
}

const DICT = defineDict({
  en: {
    browse: "Browse", builder: "Builder", journal: "Journal", plans: "Plans",
    back: "Back",
    openStylist: "Open AI Stylist",
    dismiss: "Dismiss",
    stylistTitle: "AI Stylist",
    stylistHint: "Personal outfit picks and ideas powered by AI",
    openBag: "Open bag",
    openLikes: "Open your likes",
    profileMenu: "Profile menu",
    currency: "Currency",
    myProfile: "My profile",
    theme: "Theme",
    themeName: (theme: string) => theme,
    settings: "Settings",
    logOut: "Log out",
    signIn: "Sign in",
    signUp: "Sign up",
    bag: "Bag",
    closeBag: "Close bag",
    empty: "Empty",
    items: (n: number) => `${n} ${n === 1 ? "item" : "items"}`,
    pieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"}`,
    bagEmpty: "Your bag is empty",
    bagEmptyHint: "Build an outfit in the builder and click\u00a0“Shop the Look” to add items here.",
    total: (n: number) => `Total (${n} ${n === 1 ? "item" : "items"})`,
    viewBag: "View full bag",
    signOutTitle: "Sign out?",
    signOutText: "Are you sure you want to sign out of your account?",
    cancel: "Cancel",
    signOut: "Sign out",
  },
  uk: {
    browse: "Каталог", builder: "Конструктор", journal: "Журнал", plans: "Тарифи",
    back: "Назад",
    openStylist: "Відкрити AI-стиліста",
    dismiss: "Закрити",
    stylistTitle: "AI-стиліст",
    stylistHint: "Персональні добірки та ідеї образів від AI",
    openBag: "Відкрити кошик",
    openLikes: "Відкрити вподобане",
    profileMenu: "Меню профілю",
    currency: "Валюта",
    myProfile: "Мій профіль",
    theme: "Тема",
    themeName: (theme: string) => (theme === "dark" ? "темна" : theme === "light" ? "світла" : theme),
    settings: "Налаштування",
    logOut: "Вийти",
    signIn: "Увійти",
    signUp: "Реєстрація",
    bag: "Кошик",
    closeBag: "Закрити кошик",
    empty: "Порожньо",
    items: (n: number) => `${n} ${pluralUk(n, "товар", "товари", "товарів")}`,
    pieces: (n: number) => `${n} ${pluralUk(n, "річ", "речі", "речей")}`,
    bagEmpty: "Кошик порожній",
    bagEmptyHint: "Зберіть образ у конструкторі й натисніть\u00a0«Shop the Look», щоб додати речі сюди.",
    total: (n: number) => `Разом (${n} ${pluralUk(n, "товар", "товари", "товарів")})`,
    viewBag: "Відкрити кошик повністю",
    signOutTitle: "Вийти?",
    signOutText: "Ви впевнені, що хочете вийти з акаунта?",
    cancel: "Скасувати",
    signOut: "Вийти",
  },
});

export default function Navigation() {
  const t = useDict(DICT);
  const navLinks = [
    { href: "/browse", label: t.browse },
    { href: "/builder", label: t.builder },
    { href: "/blog", label: t.journal },
    { href: "/plans", label: t.plans },
  ];
  const pathname = usePathname();
  const router = useRouter();
  const backHref = backFallback(pathname);
  const goBack = () => {
    if (backHref && window.history.length > 1) router.back();
    else if (backHref) router.push(backHref);
  };
  const [cartOpen, setCartOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [currencySubmenu, setCurrencySubmenu] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const { isOpen: stylistOpen, toggle: toggleStylist } = useStylist();
  const { signOut } = useClerk();
  const cartDrawerRef = useRef<HTMLDivElement>(null);
  // Phones get the bag as a sheet from the bottom; it plays its exit.
  const bagSheetRef = useRef<HTMLElement>(null);
  const bagCloseRef = useRef<HTMLButtonElement>(null);
  const bagOv = useOverlayPresence(cartOpen);
  const profileRef = useRef<HTMLDivElement>(null);
  const { unseenCount } = useLikes();
  const { theme, toggleTheme } = useTheme();
  const { cartItems, removeFromCart } = useCart();
  const { currency, setCurrency, formatPrice, convertToUsd } = useCurrency();
  const [aiTooltipVisible, setAiTooltipVisible] = useState(false);
  const [aiHover, setAiHover] = useState(false);
  const [cartHover, setCartHover] = useState(false);
  const [likesHover, setLikesHover] = useState(false);
  const [profileHover, setProfileHover] = useState(false);
  const aiButtonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && !localStorage.getItem("ai-tooltip-dismissed")) {
      const t = setTimeout(() => setAiTooltipVisible(true), 800);
      return () => clearTimeout(t);
    }
  }, []);

  const dismissAiTooltip = () => {
    setAiTooltipVisible(false);
    localStorage.setItem("ai-tooltip-dismissed", "1");
  };

  const isBuilder = pathname === "/builder";
  const isLikes = pathname === "/saved";

  const isDark = theme === "dark";
  const navBg = isDark ? "#0a0a0a" : "#ffffff";
  const navBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
  const navShadow = isDark ? "0 2px 20px rgba(0,0,0,0.4)" : "0 2px 20px rgba(0,0,0,0.08)";
  const navIconColor = isDark ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.6)";
  const navIconColorHover = isDark ? "rgba(255,255,255,1)" : "rgba(0,0,0,0.9)";
  const navIconBorder = isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)";
  const navIconBorderHover = isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.3)";
  const navDivider = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";
  const logoClass = isDark ? "text-white" : "text-black";
  const linkActiveClass = isDark ? "text-white" : "text-black";
  const linkMutedClass = isDark ? "text-white/40 hover:text-white/70" : "text-black/40 hover:text-black/70";
  const dotColor = isDark ? "white" : "black";
  const cartCount = cartItems.length;
  const cartTotalUsd = cartItems.reduce(
    (sum, item) => sum + convertToUsd(item.price, item.currency || "USD"),
    0,
  );

  // Rows carry every store the piece is sold in, so a row can offer a choice.
  const cartRows = useCartStores(cartItems, cartOpen);

  // Lock background scroll while the cart drawer or logout modal is open
  useScrollLock(cartOpen || logoutConfirmOpen);

  // Close the bag on click/tap outside (pointerdown fires reliably on touch).
  // Only one of the two roots is on screen; a tap inside either one stays.
  useEffect(() => {
    if (!cartOpen) return;
    const handler = (e: PointerEvent) => {
      const target = e.target as Node;
      if (cartDrawerRef.current?.contains(target) || bagSheetRef.current?.contains(target)) return;
      setCartOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [cartOpen]);

  // The phone sheet takes focus and closes on Escape, like the other sheets
  // (docs/wiki/design-system.md §12.7). An open store menu inside uses the key first.
  useEffect(() => {
    if (!cartOpen || !window.matchMedia("(max-width: 767px)").matches) return;
    bagCloseRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setCartOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [cartOpen]);

  // Close profile dropdown on click/tap outside
  useEffect(() => {
    if (!profileOpen) return;
    const handler = (e: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setCurrencySubmenu(false);
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [profileOpen]);

  return (
    <>
    <header className={`sticky top-0 left-0 right-0 z-50 pt-1.5 md:pt-[10px] transition-colors duration-300 ${isBuilder ? "hidden md:block" : ""}`}>
      <div className="max-w-[1440px] mx-auto px-3 md:px-12">
      {/* Three tracks, not space-between: the side tracks share the leftover
          width equally (1fr each), so the links in the middle track sit on the
          bar's true centre no matter how wide the right-hand cluster grows.
          Below md there are only two children, so it falls back to flex. */}
      {/* Phones: a thin token-coloured capsule with no shadow (docs/wiki/design-system.md
          §12.3). Desktop keeps the palette it has always had, passed in as
          variables so the md: classes can pick it up. */}
      <nav
        className={`h-[50px] md:h-14 flex items-center justify-between ${backHref ? "px-1" : "pl-[18px] pr-1"} md:px-6 md:grid md:grid-cols-[1fr_auto_1fr]
          rounded-full border border-[var(--border)] bg-[var(--surface)]
          md:border-[var(--nav-border)] md:bg-[var(--nav-bg)] md:shadow-[var(--nav-shadow)]
          transition-[background-color,border-color,box-shadow] duration-300`}
        style={{ "--nav-bg": navBg, "--nav-border": navBorder, "--nav-shadow": navShadow } as CSSProperties}
      >
        {/* Back — phones only, on inner pages */}
        {backHref && (
          <button
            type="button"
            onClick={goBack}
            aria-label={t.back}
            className="md:hidden shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
        )}

        {/* Logo. From md it is a grid item in the 1fr track, which a grid
            stretches to the track's full width by default — the whole empty
            left of the bar used to lead home. justify-self-start keeps the
            link as wide as the word. */}
        <Link
          href="/"
          style={{ fontFamily: "var(--font-poppins), sans-serif", fontWeight: 800 }}
          className={`max-md:relative max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-[9px] text-[17px] tracking-[0.16em] md:text-[22px] md:tracking-[0.18em] md:justify-self-start hover:opacity-70 transition-opacity duration-200 shrink-0 ${backHref ? "flex-1 text-center md:flex-none md:text-left" : ""} ${logoClass}`}
        >
          GOO
        </Link>

        {/* Desktop Nav — centered links */}
        <div className="hidden md:flex items-center justify-center gap-6 lg:gap-8">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || pathname.startsWith(link.href + "/");
            return (
              <Link
                key={link.href}
                href={link.href}
                className="relative flex flex-col items-center gap-1.5 pb-0.5"
              >
                <span className={`text-[11px] tracking-[0.14em] uppercase font-semibold transition-colors duration-200 ${
                  isActive ? linkActiveClass : linkMutedClass
                }`}>
                  {link.label}
                </span>
                {isActive && (
                  <span style={{
                    width: 4, height: 4, borderRadius: "50%",
                    background: dotColor, display: "block",
                    position: "absolute", bottom: -6,
                  }} />
                )}
              </Link>
            );
          })}
        </div>

        {/* Right Actions */}
        <div className="hidden md:flex items-center justify-end shrink-0" style={{ gap: 4 }}>
          {/* AI Stylist — icon circle */}
          <div ref={aiButtonRef} className="relative">
            <button
              onClick={() => { toggleStylist(); dismissAiTooltip(); }}
              onMouseEnter={() => setAiHover(true)}
              onMouseLeave={() => setAiHover(false)}
              aria-label={t.openStylist}
              className={`flex items-center justify-center transition-colors duration-200${aiTooltipVisible ? " ai-pulse" : ""}`}
              style={{
                width: 38, height: 38, borderRadius: "50%",
                border: `1px solid ${stylistOpen ? (isDark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.4)") : aiHover ? navIconBorderHover : navIconBorder}`,
                background: stylistOpen ? (isDark ? "white" : "black") : "transparent",
                color: stylistOpen ? (isDark ? "black" : "white") : aiHover ? navIconColorHover : navIconColor,
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em" }}>AI</span>
            </button>

            {/* AI tooltip onboarding popup */}
            {aiTooltipVisible && (
              <div
                className="absolute top-full right-0 mt-2 z-50"
                style={{
                  width: 200,
                  background: isDark ? "#1a1a1a" : "#0A0A0A",
                  border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.08)"}`,
                  borderRadius: 14,
                  padding: "12px 14px",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
                  animation: "fadeInDown 0.25s ease",
                }}
              >
                <button
                  onClick={dismissAiTooltip}
                  aria-label={t.dismiss}
                  style={{
                    position: "absolute", top: 8, right: 8,
                    width: 18, height: 18,
                    background: "rgba(255,255,255,0.1)",
                    border: "none", borderRadius: "50%",
                    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                    color: "rgba(255,255,255,0.6)",
                    fontSize: 10, lineHeight: 1,
                  }}
                >
                  ✕
                </button>
                <p style={{ fontSize: 12, fontWeight: 700, color: "#fff", marginBottom: 4, paddingRight: 18 }}>
                  {t.stylistTitle}
                </p>
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", lineHeight: 1.45, margin: 0 }}>
                  {t.stylistHint}
                </p>
              </div>
            )}
          </div>

          {/* divider */}
          <div style={{ width: 1, height: 20, background: navDivider, margin: "0 8px" }} />

          {/* Bag */}
          <div className="relative">
            <button
              onClick={() => setCartOpen(true)}
              onMouseEnter={() => setCartHover(true)}
              onMouseLeave={() => setCartHover(false)}
              aria-label={t.openBag}
              className="flex items-center justify-center transition-colors duration-200"
              style={{
                width: 38, height: 38, borderRadius: "50%",
                border: `1px solid ${cartOpen ? (isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.35)") : cartHover ? navIconBorderHover : navIconBorder}`,
                background: cartOpen ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)") : "transparent",
                color: cartHover ? navIconColorHover : navIconColor,
              }}
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 1h2l1.5 7.5h8l1.5-5.5H4" />
                <circle cx="6.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
                <circle cx="11.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
              </svg>
              {cartCount > 0 && (
                <span style={{
                  position: "absolute", top: 1, right: 1,
                  width: 15, height: 15,
                  background: isDark ? "white" : "black",
                  color: isDark ? "black" : "white",
                  borderRadius: "50%",
                  fontSize: 8, fontWeight: 700,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  lineHeight: 1,
                }}>
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              )}
            </button>
          </div>

          {/* divider */}
          <div style={{ width: 1, height: 20, background: navDivider, margin: "0 8px" }} />

          {/* Likes — the one place every hearted piece and outfit lives.
              It sits between the cart and the profile because those three are
              what a shopper comes back to; the wishlist entry that used to be
              buried in the profile menu is gone in favour of this. */}
          <SignedIn>
            <div className="relative">
              <Link
                href="/saved"
                onMouseEnter={() => setLikesHover(true)}
                onMouseLeave={() => setLikesHover(false)}
                aria-label={t.openLikes}
                aria-current={isLikes ? "page" : undefined}
                className="flex items-center justify-center transition-colors duration-200"
                style={{
                  width: 38, height: 38, borderRadius: "50%",
                  border: `1px solid ${isLikes ? (isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.35)") : likesHover ? navIconBorderHover : navIconBorder}`,
                  background: isLikes ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)") : "transparent",
                  color: isLikes || likesHover ? navIconColorHover : navIconColor,
                }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M8 13.5C8 13.5 2 9.5 2 5.5C2 3.567 3.567 2 5.5 2C6.695 2 7.739 2.6 8.368 3.531C8.997 2.6 10.041 2 11.236 2C13.169 2 14.736 3.567 14.736 5.5C14.736 9.5 8 13.5 8 13.5Z"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    fill={isLikes ? "currentColor" : "none"}
                  />
                </svg>
                {unseenCount > 0 && (
                  <span style={{
                    position: "absolute", top: 1, right: 1,
                    width: 15, height: 15,
                    background: isDark ? "white" : "black",
                    color: isDark ? "black" : "white",
                    borderRadius: "50%",
                    fontSize: 8, fontWeight: 700,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    lineHeight: 1,
                  }}>
                    {unseenCount > 9 ? "9+" : unseenCount}
                  </span>
                )}
              </Link>
            </div>

            {/* divider */}
            <div style={{ width: 1, height: 20, background: navDivider, margin: "0 8px" }} />
          </SignedIn>

          {/* Profile */}
          <SignedIn>
            <div ref={profileRef} className="relative">
              <button
                onClick={() => { setProfileOpen(v => !v); setCurrencySubmenu(false); }}
                onMouseEnter={() => setProfileHover(true)}
                onMouseLeave={() => setProfileHover(false)}
                aria-label={t.profileMenu}
                className="flex items-center justify-center transition-colors duration-200"
                style={{
                  width: 38, height: 38, borderRadius: "50%",
                  border: `1px solid ${profileOpen ? (isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.35)") : profileHover ? navIconBorderHover : navIconBorder}`,
                  background: profileOpen ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)") : "transparent",
                  color: profileHover ? navIconColorHover : navIconColor,
                }}
              >
                <AccountAvatar />
              </button>

              {profileOpen && (
                <div className="absolute top-full right-0 mt-2 w-52 rounded-2xl border border-[var(--border)] bg-[var(--background)] z-50 overflow-hidden"
                  style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.28)" }}>

                  {/* Currency overlay — covers entire panel */}
                  {currencySubmenu && (
                    <div className="absolute inset-0 rounded-2xl bg-[var(--background)] z-10 overflow-hidden flex flex-col"
                      style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.28)" }}>
                      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] shrink-0">
                        <span className="text-[11px] tracking-[0.14em] uppercase font-black text-[var(--foreground)]">{t.currency}</span>
                        <button onClick={() => setCurrencySubmenu(false)} className="text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors">
                          <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                            <path d="M1.5 1.5L10.5 10.5M10.5 1.5L1.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                      <div className="overflow-y-auto py-1">
                        {CURRENCIES.map((c) => (
                          <button key={c.code}
                            onClick={() => { setCurrency(c.code); setCurrencySubmenu(false); }}
                            className={`w-full flex items-center justify-between px-4 py-2.5 text-[12px] transition-colors hover:bg-[var(--surface)] ${currency === c.code ? "text-[var(--foreground)] font-bold" : "text-[var(--foreground)] opacity-55"}`}>
                            <span>{c.code}</span>
                            <span className="opacity-50 text-[11px]">{c.symbol}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Account */}
                  <div className="py-1.5">
                    <Link href="/profile" onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-[12px] font-medium text-[var(--foreground)] hover:bg-[var(--surface)] transition-colors">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <circle cx="8" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.2" />
                        <path d="M2.5 14C2.5 11.515 5.015 9.5 8 9.5s5.5 2.015 5.5 4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                      </svg>
                      {t.myProfile}
                    </Link>
                  </div>

                  <div className="border-t border-[var(--border)] py-1.5 relative">
                    {/* Currency — opens floating panel to the left */}
                    <button onClick={() => setCurrencySubmenu(v => !v)}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-[12px] font-medium text-[var(--foreground)] hover:bg-[var(--surface)] transition-colors">
                      <span className="flex items-center gap-3">
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="8" cy="8" r="6" />
                          <path d="M10 6.1c-.4-.8-1.1-1.2-2-1.2-1.1 0-2 .6-2 1.5 0 .9.9 1.2 2 1.4 1.1.2 2 .6 2 1.5 0 .9-.9 1.5-2 1.5-.9 0-1.6-.4-2-1.2" />
                          <path d="M8 3.8v8.4" />
                        </svg>
                        {t.currency}
                      </span>
                      <span className="flex items-center gap-1 text-[var(--foreground-muted)] text-[11px]">
                        {currency}
                        <svg width="8" height="8" viewBox="0 0 9 9" fill="none" className={`transition-transform duration-150 ${currencySubmenu ? "-rotate-90" : "rotate-90"}`}>
                          <path d="M1.5 3L4.5 6L7.5 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    </button>
                    {currencySubmenu && (
                      <div className="absolute right-full top-0 mr-2 w-36 rounded-2xl border border-[var(--border)] bg-[var(--background)] overflow-hidden z-[60]"
                        style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.28)" }}>
                        {CURRENCIES.map((c) => (
                          <button key={c.code}
                            onClick={() => { setCurrency(c.code); setCurrencySubmenu(false); }}
                            className={`w-full flex items-center justify-between px-4 py-2.5 text-[12px] transition-colors hover:bg-[var(--surface)] ${currency === c.code ? "text-[var(--foreground)] font-bold" : "text-[var(--foreground)] opacity-55"}`}>
                            <span>{c.code}</span>
                            <span className="opacity-50">{c.symbol}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <button onClick={() => { toggleTheme(); }}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-[12px] font-medium text-[var(--foreground)] hover:bg-[var(--surface)] transition-colors">
                      <span className="flex items-center gap-3">
                        {theme === "dark" ? (
                          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="8" cy="8" r="3" />
                            <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.89 11.89l1.06 1.06M11.89 4.11l1.06-1.06M3.05 12.95l1.06-1.06" />
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7z" />
                          </svg>
                        )}
                        {t.theme}
                      </span>
                      <span className="text-[var(--foreground-muted)] text-[11px] capitalize">{t.themeName(theme)}</span>
                    </button>
                  </div>

                  <div className="border-t border-[var(--border)] py-1.5">
                    <Link href="/profile?tab=account" onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-[12px] font-medium text-[var(--foreground)] hover:bg-[var(--surface)] transition-colors">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                      </svg>
                      {t.settings}
                    </Link>
                    <button onClick={() => { setProfileOpen(false); setLogoutConfirmOpen(true); }}
                      className="flex items-center gap-3 px-4 py-2.5 text-[12px] font-medium text-[var(--foreground)] opacity-60 hover:opacity-100 hover:bg-[var(--surface)] transition-[color,background-color,border-color,opacity] w-full text-left">
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 14H3a1 1 0 01-1-1V3a1 1 0 011-1h3M11 11l3-3-3-3M14 8H6" />
                      </svg>
                      {t.logOut}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </SignedIn>
          <SignedOut>
            <Link href="/login"
              className={`text-[11px] tracking-[0.12em] uppercase font-medium transition-colors ${isDark ? "text-white/50 hover:text-white" : "text-black/50 hover:text-black"}`}>
              {t.signIn}
            </Link>
            {/* Registering is its own door, not a link buried inside the sign-in
                card — /register is where ads and bookmarks land. */}
            {/* Pill, 38px tall — same shape language as the nav bar itself and
                the icon circles it sits next to. */}
            <Link href="/register"
              className={`ml-3 inline-flex items-center justify-center h-[38px] px-5 rounded-full text-[11px] tracking-[0.12em] uppercase font-medium leading-none transition-opacity hover:opacity-80 ${isDark ? "bg-white text-black" : "bg-black text-white"}`}>
              {t.signUp}
            </Link>
          </SignedOut>
        </div>

        {/* Mobile: AI and bag, 44px targets with no rings or dividers (docs/wiki/design-system.md §12.3) */}
        <div className="md:hidden flex items-center">
          <button onClick={toggleStylist} aria-label={t.openStylist} aria-pressed={stylistOpen}
            className={`w-11 h-11 rounded-full flex items-center justify-center text-[13px] font-semibold text-[var(--foreground)] transition-colors duration-200 ${
              stylistOpen ? "bg-[var(--fg-overlay-08)]" : "hover:bg-[var(--fg-overlay-05)]"
            }`}>
            AI
          </button>
          {/* Bag — mobile (the desktop button lives in the md:flex block above) */}
          <button onClick={() => setCartOpen(true)} aria-label={t.openBag}
            className="relative w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors duration-200">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 8h12l-1 12H7L6 8Z" />
              <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute top-2 right-[7px] min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--foreground)] text-[var(--surface)] text-[9px] font-bold leading-[15px] text-center">
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </button>
          {/* Profile lives in the mobile bottom nav — keep the header lean.
              Signed-out users still get a Sign in entry point here. */}
          <SignedOut>
            <Link href="/login"
              className="h-11 px-2 flex items-center text-[13px] whitespace-nowrap text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors">
              {t.signIn}
            </Link>
            <Link href="/register"
              className="ml-0.5 inline-flex items-center justify-center h-9 px-4 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[13px] font-semibold leading-none whitespace-nowrap transition-opacity hover:opacity-80">
              {t.signUp}
            </Link>
          </SignedOut>
        </div>
      </nav>
      </div>
    </header>

      {/* Bag drawer — desktop. Phones get the sheet below. */}
      {cartOpen && (
        <>
          <div className="hidden md:block fixed inset-0 z-40 bg-black/20" onClick={() => setCartOpen(false)} aria-hidden="true" />
          <div ref={cartDrawerRef} role="dialog" aria-modal="true" aria-label={t.bag}
            className="fixed top-3 right-3 bottom-3 left-3 w-auto sm:left-auto sm:w-full sm:max-w-[400px] z-50 bg-[var(--background)] rounded-2xl border border-[var(--border)] hidden md:flex flex-col animate-slide-in-right overflow-hidden"
            style={{ boxShadow: "0 8px 40px rgba(0,0,0,0.18)" }}>
            <div className="px-5 pt-5 pb-4 flex items-start justify-between shrink-0">
              <div>
                <p className="text-[20px] font-bold text-[var(--foreground)] leading-none">{t.bag}</p>
                <p className="text-[12px] text-[var(--foreground-muted)] mt-1.5">
                  {cartCount === 0 ? t.empty : t.items(cartCount)}
                </p>
              </div>
              <button onClick={() => setCartOpen(false)} aria-label={t.closeBag}
                className="-mr-1 w-8 h-8 rounded-full flex items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors">
                <CloseIcon size={13} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
              {cartItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 px-6 text-center">
                  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--border-strong)]">
                    <path d="M2 2h4l3 15h16l3-11H8" />
                    <circle cx="13" cy="27" r="2" />
                    <circle cx="23" cy="27" r="2" />
                  </svg>
                  <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">{t.bagEmpty}</p>
                  <p className="text-[11px] text-[var(--foreground-subtle)] leading-relaxed">{t.bagEmptyHint}</p>
                </div>
              ) : (
                <>
                  <ul className="flex flex-col gap-2">
                    {cartRows.map(item => (
                      <CartRow key={item.id} item={item} onRemove={removeFromCart} onNavigate={() => setCartOpen(false)} />
                    ))}
                  </ul>
                  <div className="mt-3">
                    <OpenAllPanel items={cartRows} />
                  </div>
                </>
              )}
            </div>
            {cartItems.length > 0 && (
              <div className="shrink-0 border-t border-[var(--border)] px-5 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">
                    {t.total(cartCount)}
                  </p>
                  <p className="text-[22px] font-bold text-[var(--foreground)]">{formatPrice(cartTotalUsd)}</p>
                </div>
                <Link href="/cart" onClick={() => setCartOpen(false)}
                  className="relative mt-3.5 pt-3.5 border-t border-[var(--border)] flex items-center justify-center text-[12px] font-medium text-[var(--foreground)] hover:opacity-70 transition-opacity">
                  {t.viewBag}
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="absolute right-0" aria-hidden="true">
                    <path d="M2.5 8h11M9.5 4l4 4-4 4" />
                  </svg>
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      {/* Bag — phones: a sheet from the bottom (docs/wiki/design-system.md §12.7, mockup v2 «Б · Корзина») */}
      {bagOv.rendered && (
        <div className="md:hidden">
          <div aria-hidden="true" className={bagOv.cls("ov-scrim fixed inset-0 z-50 bg-black/60 backdrop-blur-sm")} onClick={() => setCartOpen(false)} />
          <section
            ref={bagSheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bag-sheet-title"
            onTransitionEnd={bagOv.onTransitionEnd}
            className={bagOv.cls("ov-rise fixed inset-x-0 top-14 bottom-0 z-50 rounded-t-3xl bg-[var(--surface)] flex flex-col")}
          >
            <div aria-hidden="true" className="mx-auto mt-2 w-9 h-1 shrink-0 rounded-full bg-[var(--border-strong)]" />
            <div className="flex items-center pl-4 pr-1.5 py-1.5 shrink-0">
              <h2 id="bag-sheet-title" className="flex-1 text-[18px] font-semibold text-[var(--foreground)]">
                {t.bag}
                {cartCount > 0 && (
                  <span className="font-normal text-[var(--foreground-muted)]"> · {t.pieces(cartCount)}</span>
                )}
              </h2>
              <button ref={bagCloseRef} onClick={() => setCartOpen(false)} aria-label={t.closeBag}
                className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground-muted)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {cartCount === 0 ? (
              <div className="flex-1 flex flex-col justify-center px-9 pb-[120px]">
                <BagEmpty onNavigate={() => setCartOpen(false)} />
              </div>
            ) : (
              <>
                <ul className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4">
                  {cartRows.map(item => (
                    <BagRow key={item.id} item={item} onRemove={removeFromCart} onNavigate={() => setCartOpen(false)} />
                  ))}
                </ul>
                <div className="shrink-0 px-4 pt-3.5 pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-[inset_0_1px_0_var(--border)]">
                  <BagCheckout items={cartRows} total={formatPrice(cartTotalUsd)} />
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Logout confirmation modal */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center"
          style={{ backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", background: "rgba(0,0,0,0.45)" }}
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 20,
              padding: "28px 28px 24px",
              width: 300,
              boxShadow: "0 24px 64px rgba(0,0,0,0.35)",
              animation: "fadeInDown 0.2s ease",
            }}
          >
            <p style={{ fontSize: 16, fontWeight: 700, color: "var(--foreground)", marginBottom: 8 }}>
              {t.signOutTitle}
            </p>
            <p style={{ fontSize: 13, color: "var(--foreground-muted)", marginBottom: 24, lineHeight: 1.5 }}>
              {t.signOutText}
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => setLogoutConfirmOpen(false)}
                style={{
                  flex: 1, height: 40, borderRadius: 10, fontSize: 13, fontWeight: 600,
                  background: "var(--fg-overlay-05)",
                  border: "1px solid var(--border)",
                  color: "var(--foreground)",
                  cursor: "pointer",
                  transition: "opacity 0.15s",
                }}
              >
                {t.cancel}
              </button>
              <button
                onClick={() => { setLogoutConfirmOpen(false); signOut({ redirectUrl: "/" }); }}
                style={{
                  flex: 1, height: 40, borderRadius: 10, fontSize: 13, fontWeight: 600,
                  background: "var(--foreground)",
                  border: "none",
                  color: "var(--background)",
                  cursor: "pointer",
                  transition: "opacity 0.15s",
                }}
              >
                {t.signOut}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
