"use client";

import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import Navigation from "@/components/layout/Navigation";
import Footer from "@/components/layout/Footer";
import MobileBottomNav, { hasBuyBar } from "@/components/layout/MobileBottomNav";
import { StylistProvider, useStylist } from "@/lib/context/stylist-context";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";

// The drawer is ~800 lines and only needed once the user opens the stylist —
// keep it out of the initial bundle of every page.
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
      <OnboardingGate />
      <Navigation />
      {/* The room for the phone tab bar is added once, under the footer — the
          last thing in the flow. The builder has no footer and lays itself out.
          A page with a buy bar (64px, not 50) needs a little more. */}
      <main>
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
      {!isBuilder && (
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
