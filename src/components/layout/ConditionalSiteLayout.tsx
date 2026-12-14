"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { useState } from "react";
import Navigation from "@/components/layout/Navigation";
import Footer from "@/components/layout/Footer";
import MobileBottomNav, { hasBuyBar } from "@/components/layout/MobileBottomNav";
import { StylistProvider, useStylist } from "@/lib/context/stylist-context";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { defineDict } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";

const DICT = defineDict({
  en: { skip: "Skip to content" },
  uk: { skip: "Перейти до змісту" },
});

/**
 * The first stop of the Tab key (G2-101): hidden until focused, then a pill in
 * the top-left corner. Moves focus to the page itself, past the header.
 */
function SkipLink() {
  const t = useDict(DICT);
  return (
    <a
      href="#main-content"
      onClick={(e) => {
        const main = document.getElementById("main-content");
        if (!main) return;
        e.preventDefault();
        main.focus();
        main.scrollIntoView({ block: "start" });
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:inline-flex focus:items-center focus:h-10 focus:px-4 focus:rounded-full focus:bg-[var(--foreground)] focus:text-[var(--background)] focus:text-[13px] focus:font-medium"
    >
      {t.skip}
    </a>
  );
}

// The drawer is ~800 lines and only needed once the user opens the stylist —
// keep it out of the initial bundle of every page. It is also drawn only from
// the first time it opens (G2-164): rendered closed, `dynamic` still fetched
// and ran its code and effects right after hydration on every page.
const StylistDrawer = dynamic(
  () => import("@/components/stylist/StylistDrawer").then((m) => m.StylistDrawer),
  { ssr: false }
);

interface ConditionalSiteLayoutProps {
  children: React.ReactNode;
}

// The page, one component level down from <main> (G2-69). The page arrives as
// React Server Components data, and while the code of its first client piece
// is still downloading the page itself is a placeholder that "suspends". If it
// sits straight inside a plain HTML element, React (the 19.3 build Next 16
// ships) hydrates that element, stops at the placeholder, and on retry tries to
// match the same element a second time — one step further into the server
// HTML. It finds the page's
// first child instead of <main>, throws #418 and redraws the whole page. Inside
// a component the retry starts from the component, which matches nothing, so
// hydration simply waits for the code. Visitors see no difference.
function PageSlot({ children }: ConditionalSiteLayoutProps) {
  return children;
}

function SiteLayout({ children }: ConditionalSiteLayoutProps) {
  const pathname = usePathname();
  const { isOpen, close } = useStylist();
  // Stays mounted after the first open, so a reopened chat keeps its state.
  const [stylistUsed, setStylistUsed] = useState(false);
  if (isOpen && !stylistUsed) setStylistUsed(true);

  // Both auth routes are Clerk catch-alls, so a single sign-in walks through
  // /login, /login/factor-one, /login/reset-password-… . Matching only the exact
  // path put the site header, footer and bottom nav back on top of the
  // full-screen auth layout from the second step onwards — and on /register from
  // the very first, since it was never listed here at all.
  const isAuthPage =
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/register" ||
    pathname.startsWith("/register/");

  const isBarePage =
    pathname.startsWith("/goo-studio") ||
    isAuthPage ||
    pathname === "/report" ||
    // The onboarding wizard (G2-24) is a full screen of its own, like sign-up.
    pathname === "/welcome";

  const isBuilder = pathname === "/builder";

  if (isBarePage) {
    return <>{children}</>;
  }

  return (
    <>
      <SkipLink />
      <OnboardingGate />
      <Navigation />
      {/* The room for the phone tab bar is added once, under the footer — the
          last thing in the flow. The builder has no footer and lays itself out.
          A page with a buy bar (64px, not 50) needs a little more. */}
      <main id="main-content" tabIndex={-1} className="outline-none!">
        {/* Раньше здесь стоял PageTransition: он держал каждую страницу
            прозрачной 350 мс после того, как контент уже приехал с сервера,
            и делал это через shorthand `y` Framer Motion — то есть через rAF
            в главном потоке, ровно в те кадры, когда идёт гидратация нового
            маршрута. Плюс transform на обёртке всей страницы создавал
            containing block, и `position: fixed` внутри (шапка, нижняя
            навигация, открытые оверлеи) на это время считался от неё.
            Переход между страницами — действие из категории «десятки раз за
            сессию», и анимации, которая ничего не объясняет, оно не стоит. */}
        <PageSlot>{children}</PageSlot>
      </main>
      {/* Footer: hidden entirely on builder */}
      {!isBuilder && (
        <div className={`${hasBuyBar(pathname) ? "pb-[calc(env(safe-area-inset-bottom)+82px)]" : "pb-[calc(env(safe-area-inset-bottom)+68px)]"} md:pb-0`}>
          <Footer />
        </div>
      )}
      {/* Stylist drawer — skip on builder page (builder manages its own with outfit context) */}
      {!isBuilder && stylistUsed && (
        <StylistDrawer
          isOpen={isOpen}
          onClose={close}
          surface="browse"
          position="fixed"
        />
      )}

      <MobileBottomNav />
    </>
  );
}

export default function ConditionalSiteLayout({ children }: ConditionalSiteLayoutProps) {
  return (
    <StylistProvider>
      <SiteLayout>{children}</SiteLayout>
    </StylistProvider>
  );
}
