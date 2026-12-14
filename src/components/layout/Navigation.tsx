"use client";

import { stylistIntent } from "@/components/stylist/preload";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useLikes } from "@/lib/context/likes-context";
import { useCart } from "@/lib/context/cart-context";
import { useCurrency, CURRENCIES } from "@/lib/context/currency-context";
import { useClerk } from "@clerk/nextjs";
import { SignedIn, SignedOut, useAuth, useUser } from "@/components/auth/clerk-client";
import { useStylist } from "@/lib/context/stylist-context";
import { useTheme } from "@/lib/context/theme-context";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import { useScrollLock } from "@/lib/hooks/useScrollLock";
import { useOverlayPresence } from "@/lib/hooks/useOverlayPresence";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { CloseIcon, cartTotalText, useCartStores } from "@/components/cart/bag-basics";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";
import MobileMenu from "@/components/layout/MobileMenu";

// What the bag shows inside — its rows and the buy step — loads on the way to
// the first open, not with every page (G2-156). The bag opens once the code is
// here, so it opens full, never empty for a frame; pointing at or focusing the
// bag button starts the load, so a tap rarely waits for it.
type BagParts = typeof import("@/components/cart/CartPanel");
let bagParts: Promise<BagParts> | null = null;
function loadBag(): Promise<BagParts> {
  bagParts ??= import("@/components/cart/CartPanel").catch((err) => {
    bagParts = null; // a failed load is tried again on the next tap
    throw err;
  });
  return bagParts;
}
const preloadBag = () => { loadBag().catch(() => {}); };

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

/** A 44px round icon button in the desktop bar: no ring, a soft fill on hover. */
const ICON_BTN =
  "relative w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors duration-200";
/** The count on the bag and likes buttons (docs/wiki/design-system.md §5.11). */
const COUNT_BADGE =
  "absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[9px] font-bold leading-4 text-center";

function BagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5c.5 4.6 2.9 7 7.5 7.5-4.6.5-7 2.9-7.5 7.5-.5-4.6-2.9-7-7.5-7.5 4.6-.5 7-2.9 7.5-7.5Z" />
      <path d="M19 15.5c.2 1.8 1.2 2.8 3 3-1.8.2-2.8 1.2-3 3-.2-1.8-1.2-2.8-3-3 1.8-.2 2.8-1.2 3-3Z" />
    </svg>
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
    mainNav: "Main",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    openStylist: "Open AI Stylist",
    dismiss: "Dismiss",
    stylistTitle: "AI Stylist",
    stylistShort: "AI Stylist",
    stylistHint: "Personal outfit picks and ideas powered by AI",
    openBag: "Open bag",
    // With a count on the button the spoken name holds the same digits, so
    // voice control finds it by what is on screen (WCAG 2.5.3, G2-119).
    openBagCount: (shown: string) => `Open bag, ${shown} ${shown === "1" ? "item" : "items"}`,
    openLikes: "Open your likes",
    openLikesCount: (shown: string) => `Open your likes, ${shown} new`,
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
    mainNav: "Головне меню",
    openMenu: "Відкрити меню",
    closeMenu: "Закрити меню",
    // Starts with the visible «AI-стиліст» (WCAG 2.5.3, G2-119): «Відкрити
    // AI-стиліста» declines the word, and voice control no longer matched it.
    openStylist: "AI-стиліст: відкрити",
    dismiss: "Закрити",
    stylistTitle: "AI-стиліст",
    // Tablets (768–1023 px): the Ukrainian words are longer and the full
    // label pushed «Реєстрація» off the screen (G2-117).
    stylistShort: "AI",
    stylistHint: "Персональні добірки та ідеї образів від AI",
    openBag: "Відкрити кошик",
    openBagCount: (shown: string) => `Відкрити кошик, ${shown} ${shown === "9+" ? "товарів" : pluralUk(Number(shown), "товар", "товари", "товарів")}`,
    openLikes: "Відкрити вподобане",
    openLikesCount: (shown: string) => `Відкрити вподобане, ${shown} нових`,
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
    bagEmptyHint: "Зберіть образ у конструкторі й натисніть\u00a0«Купити образ», щоб додати речі сюди.",
    total: (n: number) => `Разом (${n} ${pluralUk(n, "товар", "товари", "товарів")})`,
    viewBag: "Відкрити кошик повністю",
    signOutTitle: "Вийти?",
    signOutText: "Ви впевнені, що хочете вийти з акаунта?",
    cancel: "Скасувати",
    signOut: "Вийти",
  },
});

// The guest's sign-in links. AuthPending draws them invisible in the same
// classes, so the place they take is held from the first paint (G2-168).
const SIGN_IN_DESKTOP = "h-11 px-2 lg:px-3 flex items-center text-[14px] font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors";
const SIGN_UP_DESKTOP = "ml-1 h-11 px-4 lg:px-5 inline-flex items-center justify-center rounded-full bg-[var(--foreground)] text-[var(--background)] text-[14px] font-semibold leading-none transition-opacity hover:opacity-80";
const SIGN_IN_PHONE = "h-11 px-2.5 flex items-center text-[14px] whitespace-nowrap text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors";

/**
 * Holds the guest's place in the header until we know who is visiting
 * (G2-168). The server never knows (G2-69), so the sign-in links used to
 * appear only after hydration and push the buttons beside them sideways. This
 * draws the same links, invisible and out of reach, until `SignedIn` or
 * `SignedOut` takes over: a guest — almost every first visit — then sees no
 * move at all. A signed-in visitor's likes and profile replace it as before.
 */
function AuthPending({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { isLoaded } = useAuth();
  const known = useHydrated() && isLoaded;
  if (known) return null;
  return (
    <div aria-hidden="true" inert className={`invisible flex items-center ${className}`}>
      {children}
    </div>
  );
}

export default function Navigation() {
  const t = useDict(DICT);
  const pathname = usePathname();
  const navLinks = [
    { href: "/browse", label: t.browse },
    { href: "/builder", label: t.builder },
    { href: "/blog", label: t.journal },
    { href: "/plans", label: t.plans },
  ].map((link) => ({ ...link, active: pathname === link.href || pathname.startsWith(link.href + "/") }));
  const router = useRouter();
  const backHref = backFallback(pathname);
  const goBack = () => {
    if (backHref && window.history.length > 1) router.back();
    else if (backHref) router.push(backHref);
  };
  const [cartOpen, setCartOpen] = useState(false);
  const [bag, setBag] = useState<BagParts | null>(null);
  const openBag = () => {
    loadBag().then((parts) => { setBag(parts); setCartOpen(true); }, () => {});
  };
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
  const { currency, setCurrency, formatPrice } = useCurrency();
  const [aiTooltipVisible, setAiTooltipVisible] = useState(false);
  // The phone menu remembers the page it was opened on, so going to another
  // page closes it without an effect: it is open only while that page is.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const menuOv = useOverlayPresence(menuOpen);
  const menuRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const closeMenu = () => setMenuPath(null);

  useEffect(() => {
    if (typeof window !== "undefined" && !localStorage.getItem("ai-tooltip-dismissed")) {
      const t = setTimeout(() => setAiTooltipVisible(true), 800);
      return () => clearTimeout(t);
    }
  }, []);

  // The first-visit hint hangs under the header, over the top of the page:
  // on the builder that is the search field, elsewhere the breadcrumbs. Only
  // the home page has nothing there, so only it shows the hint (G2-80).
  const showAiTooltip = aiTooltipVisible && pathname === "/";

  const dismissAiTooltip = () => {
    setAiTooltipVisible(false);
    localStorage.setItem("ai-tooltip-dismissed", "1");
  };

  const isBuilder = pathname === "/builder";
  const isLikes = pathname === "/saved";

  const cartCount = cartItems.length;
  // What the count badges show, and the spoken names that contain it (G2-119).
  const cartShown = cartCount > 9 ? "9+" : String(cartCount);
  const bagName = cartCount > 0 ? t.openBagCount(cartShown) : t.openBag;
  // The rows' printed prices added up, so the total matches them (G2-129).
  const cartTotal = cartTotalText(cartItems, formatPrice, currency);

  // Rows carry every store the piece is sold in, so a row can offer a choice.
  const cartRows = useCartStores(cartItems, cartOpen);

  // Lock background scroll while the cart drawer or logout modal is open
  useScrollLock(cartOpen || logoutConfirmOpen || menuOpen);

  // The phone menu closes on Escape, like the sheets. It is modal (G2-117):
  // Tab and Shift+Tab go round the menu and the header above it (close, bag,
  // AI) and never reach the page underneath.
  useDialogFocus(menuOpen, { containers: [menuRef], alsoReachable: [headerRef], onEscape: () => setMenuPath(null) });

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

  // The bag — the phone sheet and the desktop drawer alike — takes focus, keeps
  // Tab inside, closes on Escape and gives focus back to the button that opened
  // it (docs/wiki/design-system.md §12.7, G2-101). An open store menu inside
  // uses the key first.
  useDialogFocus(cartOpen, {
    containers: [bagSheetRef, cartDrawerRef],
    initialFocus: bagCloseRef,
    onEscape: () => setCartOpen(false),
  });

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
    {/* One flat bar across the full width on every page (G2-19): no floating
        capsule. The background is the page's own, a touch see-through, and a
        hairline marks where the page scrolls under it. Phones 56px (the bag
        sheet and the cart's sticky strip sit under it), desktop 64px. */}
    <header ref={headerRef} className={`sticky top-0 left-0 right-0 z-50 border-b border-[var(--border)] bg-[var(--bg-overlay-95)] backdrop-blur-md ${isBuilder ? "hidden md:block" : ""}`}>
      {/* Three tracks from md, not space-between: the side tracks share the
          leftover width equally (1fr each), so the links in the middle sit on
          the bar's true centre however wide the right-hand cluster grows. */}
      <nav
        aria-label={t.mainNav}
        className={`max-w-[1440px] mx-auto h-14 md:h-16 flex items-center ${backHref ? "pl-1" : "pl-4"} pr-1 md:px-6 lg:px-12 md:grid md:grid-cols-[1fr_auto_1fr]`}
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
            stretches to the track's full width by default — justify-self-start
            keeps the link as wide as the word. The ::after makes it a 44px
            target without growing the word. */}
        <Link
          href="/"
          onClick={closeMenu}
          style={{ fontFamily: "var(--font-poppins), sans-serif", fontWeight: 800 }}
          className="relative after:absolute after:-inset-x-2 after:-inset-y-3 shrink-0 text-[18px] tracking-[0.16em] md:text-[22px] md:tracking-[0.18em] md:justify-self-start text-[var(--foreground)] hover:opacity-70 transition-opacity duration-200"
        >
          GOO
        </Link>

        {/* Desktop sections. The current one is in full colour with a 2px line
            on the bar's bottom edge; the others are muted. */}
        <div className="hidden md:flex items-stretch self-stretch justify-center gap-1 lg:gap-2">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? "page" : undefined}
              className={`relative px-2 lg:px-3 flex items-center text-[14px] whitespace-nowrap transition-colors duration-200 ${
                link.active
                  ? "text-[var(--foreground)] font-semibold after:absolute after:inset-x-2 lg:after:inset-x-3 after:-bottom-px after:h-[2px] after:rounded-full after:bg-[var(--foreground)]"
                  : "text-[var(--foreground-muted)] font-medium hover:text-[var(--foreground)]"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Right actions, desktop. Nothing here wraps: a squeezed 1fr track
            would otherwise break "AI Stylist" and "Sign up" onto two lines and
            push the last button off a tablet screen (G2-117). The track takes
            its full width and the links in the middle give way instead. */}
        <div className="hidden md:flex items-center justify-end gap-1 shrink-0 whitespace-nowrap">
          {/* AI Stylist — the one labelled button, so a new visitor sees what it is */}
          <div className="relative mr-1">
            <button
              {...stylistIntent}
              onClick={() => { toggleStylist(); dismissAiTooltip(); }}
              aria-label={t.openStylist}
              aria-pressed={stylistOpen}
              className={`h-11 px-4 rounded-full flex items-center gap-2 text-[13px] font-semibold transition-colors duration-200${showAiTooltip ? " ai-pulse" : ""} ${
                stylistOpen
                  ? "bg-[var(--foreground)] text-[var(--background)]"
                  : "bg-[var(--fg-overlay-05)] text-[var(--foreground)] hover:bg-[var(--fg-overlay-08)]"
              }`}
            >
              <SparkIcon />
              <span className="lg:hidden">{t.stylistShort}</span>
              <span className="hidden lg:inline">{t.stylistTitle}</span>
            </button>

            {/* First-visit hint under the button */}
            {showAiTooltip && (
              <div
                className="absolute top-full right-0 mt-2 z-50 w-[220px] rounded-2xl bg-[var(--foreground)] text-[var(--background)] pl-4 pr-9 py-3"
                style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.25)", animation: "fadeInDown 0.25s ease" }}
              >
                <button
                  onClick={dismissAiTooltip}
                  aria-label={t.dismiss}
                  className="absolute top-0.5 right-0.5 w-9 h-9 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity"
                >
                  <CloseIcon size={10} />
                </button>
                <p className="text-[12px] font-semibold">{t.stylistTitle}</p>
                <p className="mt-1 text-[11.5px] leading-[1.45] opacity-70">{t.stylistHint}</p>
              </div>
            )}
          </div>

          {/* Bag */}
          <button
            onClick={openBag}
            onPointerEnter={preloadBag}
            onPointerDown={preloadBag}
            onFocus={preloadBag}
            aria-label={bagName}
            data-bag-button
            className={`${ICON_BTN} ${cartOpen ? "bg-[var(--fg-overlay-08)]" : ""}`}
          >
            <BagIcon />
            {cartCount > 0 && <span className={COUNT_BADGE}>{cartShown}</span>}
          </button>

          {/* Likes — the one place every hearted piece and outfit lives. */}
          <SignedIn>
            <Link
              href="/saved"
              aria-label={unseenCount > 0 ? t.openLikesCount(unseenCount > 9 ? "9+" : String(unseenCount)) : t.openLikes}
              aria-current={isLikes ? "page" : undefined}
              className={`${ICON_BTN} ${isLikes ? "bg-[var(--fg-overlay-08)]" : ""}`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill={isLikes ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z" />
              </svg>
              {unseenCount > 0 && <span className={COUNT_BADGE}>{unseenCount > 9 ? "9+" : unseenCount}</span>}
            </Link>
          </SignedIn>

          {/* Profile */}
          <SignedIn>
            <div ref={profileRef} className="relative">
              <button
                onClick={() => { setProfileOpen(v => !v); setCurrencySubmenu(false); }}
                aria-label={t.profileMenu}
                aria-expanded={profileOpen}
                className={`${ICON_BTN} ${profileOpen || pathname === "/profile" ? "bg-[var(--fg-overlay-08)]" : ""}`}
              >
                <span className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center shadow-[0_0_0_1px_var(--border)]">
                  <AccountAvatar />
                </span>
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
            <Link href="/login" className={SIGN_IN_DESKTOP}>{t.signIn}</Link>
            {/* Registering is its own door — /register is where ads and bookmarks land. */}
            <Link href="/register" className={SIGN_UP_DESKTOP}>{t.signUp}</Link>
          </SignedOut>
          <AuthPending className="gap-1">
            <span className={SIGN_IN_DESKTOP}>{t.signIn}</span>
            <span className={SIGN_UP_DESKTOP}>{t.signUp}</span>
          </AuthPending>
        </div>

        {/* Phones: AI, bag and the menu, 44px targets with no rings. Profile and
            likes live in the bottom tab bar; a guest finds Sign in in the menu. */}
        <div className="md:hidden ml-auto flex items-center">
          <SignedOut>
            <Link href="/login" onClick={closeMenu} className={SIGN_IN_PHONE}>{t.signIn}</Link>
          </SignedOut>
          <AuthPending>
            <span className={SIGN_IN_PHONE}>{t.signIn}</span>
          </AuthPending>
          <button {...stylistIntent} onClick={() => { closeMenu(); toggleStylist(); }} aria-label={t.openStylist} aria-pressed={stylistOpen}
            className={`w-11 h-11 rounded-full flex items-center justify-center text-[13px] font-semibold text-[var(--foreground)] transition-colors duration-200 ${
              stylistOpen ? "bg-[var(--fg-overlay-08)]" : "hover:bg-[var(--fg-overlay-05)]"
            }`}>
            AI
          </button>
          <button onClick={() => { closeMenu(); openBag(); }} onPointerDown={preloadBag} onFocus={preloadBag} aria-label={bagName} data-bag-button
            className="relative w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors duration-200">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 8h12l-1 12H7L6 8Z" />
              <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
            </svg>
            {cartCount > 0 && (
              <span className="absolute top-2 right-[7px] min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--foreground)] text-[var(--background)] text-[9px] font-bold leading-[15px] text-center">
                {cartShown}
              </span>
            )}
          </button>
          <button
            onClick={() => setMenuPath(menuOpen ? null : pathname)}
            aria-label={menuOpen ? t.closeMenu : t.openMenu}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            className={`w-11 h-11 rounded-full flex items-center justify-center text-[var(--foreground)] transition-colors duration-200 ${
              menuOpen ? "bg-[var(--fg-overlay-08)]" : "hover:bg-[var(--fg-overlay-05)]"
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </nav>
    </header>

      {menuOv.rendered && (
        <MobileMenu
          id="site-menu"
          ref={menuRef}
          links={navLinks}
          className={menuOv.cls("ov-scrim")}
          onTransitionEnd={menuOv.onTransitionEnd}
          onClose={closeMenu}
        />
      )}

      {/* Bag drawer — desktop. Phones get the sheet below. */}
      {cartOpen && bag && (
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
                      <bag.CartRow key={item.id} item={item} onRemove={removeFromCart} onNavigate={() => setCartOpen(false)} />
                    ))}
                  </ul>
                  <div className="mt-3">
                    <bag.OpenAllPanel items={cartRows} />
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
                  <p className="text-[22px] font-bold text-[var(--foreground)]">{cartTotal}</p>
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
      {bagOv.rendered && bag && (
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
                <bag.BagEmpty onNavigate={() => setCartOpen(false)} />
              </div>
            ) : (
              <>
                <ul className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4">
                  {cartRows.map(item => (
                    <bag.BagRow key={item.id} item={item} onRemove={removeFromCart} onNavigate={() => setCartOpen(false)} />
                  ))}
                </ul>
                <div className="shrink-0 px-4 pt-3.5 pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-[inset_0_1px_0_var(--border)]">
                  <bag.BagCheckout items={cartRows} total={cartTotal} />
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
