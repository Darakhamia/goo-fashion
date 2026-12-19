import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { preload } from "react-dom";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkJsScriptUrl } from "@clerk/shared/loadClerkJsScript";
import { LikesProvider } from "@/lib/context/likes-context";
import { AuthProvider } from "@/lib/context/auth-context";
import { ThemeProvider } from "@/lib/context/theme-context";
import { CartProvider } from "@/lib/context/cart-context";
import { CurrencyProvider } from "@/lib/context/currency-context";
import { storefrontRates } from "@/lib/server/fx";
import { LocaleProvider } from "@/lib/context/locale-context";
import ConditionalSiteLayout from "@/components/layout/ConditionalSiteLayout";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import PostHogTracker from "@/components/analytics/PostHogTracker";
import CookieConsentBanner from "@/components/consent/CookieConsentBanner";
import BugReportButton from "@/components/internal/BugReportButton";
import MotionProvider from "@/components/layout/MotionProvider";
import { Suspense } from "react";
import { CHUNK_RECOVERY_SCRIPT } from "@/lib/chunk-recovery";

// Inter Tight and Poppins 500 are declared in globals.css (G2-163): next/font
// put them in a stylesheet of their own, a second file the browser waited for
// before the first paint. Their Latin files are fetched at once, as next/font
// did; the other scripts load only when a page has such letters.
const FONT_PRELOADS = ["/fonts/inter-tight-latin.83d548cd.woff2", "/fonts/poppins-500-latin.289e0afc.woff2"];

export const metadata: Metadata = {
  // Resolves all relative canonical/og URLs against the canonical non-www origin.
  metadataBase: new URL(SITE_URL),
  // Pages give their title without the brand; the template adds it. The default
  // only shows on pages that set no title (404, error).
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  applicationName: SITE_NAME,
  // No canonical, og:url, og:title or description here: each page states its
  // own (lib/seo `pageMetadata`). Inherited from this layout they made every
  // page without its own claim to be the homepage.
  openGraph: {
    siteName: SITE_NAME,
    type: "website",
  },
  // Only the card type: with no twitter:title/description of its own, Next fills
  // them from each page's Open Graph tags. Setting them here made every page
  // that doesn't repeat a twitter block (products, outfits, the journal) share
  // the homepage's title on X.
  twitter: {
    card: "summary_large_image",
  },
  verification: siteVerification(),
};

/**
 * Ownership tags for Google Search Console and Bing Webmaster Tools, when the
 * codes are set. Verifying by DNS record instead needs neither (.env.example).
 */
function siteVerification(): Metadata["verification"] {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = process.env.BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}

// viewportFit: "cover" lets the page extend under the iPhone notch/home-indicator
// so `env(safe-area-inset-*)` returns real values for our fixed bottom nav & sheets.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Fallback key satisfies Clerk's base64 format check (pk_test_ + base64("clerk.example.com$"))
// so the build succeeds when the real key isn't present in the build environment.
const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "pk_test_Y2xlcmsuZXhhbXBsZS5jb20k";

// Where Clerk may send a visitor after sign-in or sign-up (`redirect_url`):
// only our own site. Any other address falls back to the form's default, the
// home page (G2-179). The page's own origin is always allowed by Clerk too.
const ALLOWED_REDIRECT_ORIGINS = ["https://goo-fashion.com", "http://localhost:3000"];

// The script tag ClerkProvider prints loads our small stand-in instead of
// Clerk's core (~90 KB): it loads the core at once for a signed-in visitor and
// holds it back for a guest until a Clerk window or the idle page asks for it
// (G2-162, public/clerk-deferred.js). The core's own address, worked out by
// Clerk's own rule, rides along in `src`.
const clerkCoreUrl = clerkJsScriptUrl({
  publishableKey: clerkKey,
  clerkJSUrl: process.env.NEXT_PUBLIC_CLERK_JS_URL,
  clerkJSVersion: process.env.NEXT_PUBLIC_CLERK_JS_VERSION,
  proxyUrl: process.env.NEXT_PUBLIC_CLERK_PROXY_URL,
  domain: process.env.NEXT_PUBLIC_CLERK_DOMAIN,
});
const clerkJSUrl = `/clerk-deferred.js?v=1&src=${encodeURIComponent(clerkCoreUrl)}`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Every page prints prices with the table its title and markup use (G2-107).
  const { rates } = await storefrontRates();
  for (const href of FONT_PRELOADS) preload(href, { as: "font", type: "font/woff2", crossOrigin: "" });
  return (
    <ClerkProvider publishableKey={clerkKey} clerkJSUrl={clerkJSUrl} allowedRedirectOrigins={ALLOWED_REDIRECT_ORIGINS}>
      <html
        lang="en"
        suppressHydrationWarning
        className="dark"
      >
        <head>
          {/* First in <head>: reloads once when a file of another build fails to load (G2-161, lib/chunk-recovery.ts) */}
          <script dangerouslySetInnerHTML={{ __html: CHUNK_RECOVERY_SCRIPT }} />
          {/* Inline script prevents flash of wrong theme on load */}
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var t=localStorage.getItem('goo-theme');var dark=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches)||(t!=='light'&&t!=='system');if(dark){document.documentElement.classList.add('dark')}else{document.documentElement.classList.remove('dark')}}catch(e){document.documentElement.classList.add('dark')}})()`,
            }}
          />
          {/* The chosen language for <html lang> before hydration (text switches after mount — lib/i18n/locale.ts) */}
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var l=localStorage.getItem('goo-lang');if(l==='en'||l==='uk')document.documentElement.lang=l}catch(e){}})()`,
            }}
          />
        </head>
        <body className="antialiased">
          <LocaleProvider>
            <ThemeProvider>
              <AuthProvider>
                <LikesProvider>
                  <CartProvider>
                    <CurrencyProvider initialRates={rates}>
                      <MotionProvider>
                        <ConditionalSiteLayout>{children}</ConditionalSiteLayout>
                      </MotionProvider>
                      <AnalyticsTracker />
                      {/* useSearchParams requires a Suspense boundary */}
                      <Suspense fallback={null}>
                        <PostHogTracker />
                      </Suspense>
                      <BugReportButton />
                      <CookieConsentBanner />
                    </CurrencyProvider>
                  </CartProvider>
                </LikesProvider>
              </AuthProvider>
            </ThemeProvider>
          </LocaleProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
