import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import CookieSettings from "@/components/consent/CookieSettings";
import ByLocale from "@/components/i18n/ByLocale";
import type { LegalSection } from "@/lib/i18n/legal";
import { STRINGS_UK, SECTIONS_UK, type CookieStrings } from "./uk";
import { OPERATOR } from "@/lib/legal-entity";

export const metadata: Metadata = pageMetadata({
  title: "Cookie Policy & Browser Storage",
  description: "Every cookie and browser-storage key Goo Fashion uses, and how to manage them.",
  path: "/cookie",
});

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-[var(--foreground-muted)] leading-relaxed max-md:text-base max-md:leading-[1.6] max-md:text-[var(--foreground)]">{children}</p>;
}

function SubLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] mb-2 max-md:text-[15px] max-md:font-semibold max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground)] max-md:mb-1.5">
      {children}
    </p>
  );
}

function StorageKey({ name, purpose }: { name: string; purpose: string }) {
  return (
    <li className="flex items-start gap-3 text-sm leading-relaxed max-md:text-base max-md:leading-[1.6]">
      <span className="mt-2 w-1 h-1 rounded-full bg-[var(--foreground-subtle)] shrink-0 max-md:mt-[11px]" />
      <span className="text-[var(--foreground-muted)]">
        <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">{name}</span>
        {" — "}
        {purpose}
      </span>
    </li>
  );
}

const SECTIONS: LegalSection[] = [
  {
    number: "1",
    title: "Cookies and Similar Technologies",
    content: (
      <div className="space-y-3">
        <P>
          Cookies are small text files a website places on your device. Browsers also offer local storage and
          session storage — key-value stores that stay on your device and, unlike cookies, are not sent to
          servers with every request.
        </P>
        <P>
          Goo Fashion deliberately keeps cookies to a minimum. Most of what we remember about your visit lives
          in local storage on your own device, and our first-party analytics works without any cookies at all.
        </P>
      </div>
    ),
  },
  {
    number: "2",
    title: "Cookies We Set",
    content: (
      <div className="space-y-6">
        <div>
          <SubLabel>Essential — sign-in (Clerk)</SubLabel>
          <P>
            Our authentication provider Clerk sets cookies (names beginning with{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">__session</span>,{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">__client</span>,{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">__client_uat</span> and other{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">__clerk</span>-prefixed names) to keep
            you signed in and protect your account against forged requests. These are strictly necessary and
            cannot be switched off while using an account. Clerk&rsquo;s sign-in address (clerk.goo-fashion.com)
            also gets Cloudflare&rsquo;s{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">__cf_bm</span> and{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">_cfuvid</span>, which tell people from automated traffic.
          </P>
        </div>
        <div>
          <SubLabel>Analytics — PostHog (only with your consent)</SubLabel>
          <P>
            When product analytics is enabled, a banner asks for your consent before anything loads. Only
            after you press &ldquo;Accept&rdquo; does PostHog store an anonymous visitor identifier in a cookie
            and local storage (names beginning with{" "}
            <span className="font-mono text-xs text-[var(--foreground)] max-md:text-[13px]">ph_</span>) to understand how features
            are used. Data is processed on PostHog&rsquo;s EU servers and we do not attach your name or email to
            it. If you decline — or simply ignore the banner — PostHog is never loaded and sets nothing. You can
            change your choice at any time in section 6 below.
          </P>
        </div>
      </div>
    ),
  },
  {
    number: "3",
    title: "Analytics Without Cookies",
    content: (
      <div className="space-y-3">
        <P>
          Our own traffic measurement is cookieless. It uses a random session identifier kept in local storage
          for a rolling 30-minute session, and records pages viewed, referrer, coarse device class and country.
          It does not store your IP address or full browser signature.
        </P>
      </div>
    ),
  },
  {
    number: "4",
    title: "Local Storage We Use",
    content: (
      <div className="space-y-6">
        <div>
          <SubLabel>Preferences</SubLabel>
          <ul className="list-none space-y-2">
            <StorageKey name="goo-theme" purpose="light or dark theme" />
            <StorageKey name="goo-cookie-consent" purpose="your analytics-cookie choice from the consent banner" />
            <StorageKey name="goo-currency" purpose="your display currency" />
            <StorageKey name="goo-lang" purpose="your site language (English or Ukrainian)" />
            <StorageKey name="goo-exchange-rates" purpose="cached exchange rates (1 hour)" />
            <StorageKey name="ai-tooltip-dismissed" purpose="remembers a dismissed hint" />
            <StorageKey name="goo-browse-size" purpose="large or small product cards in the catalogue" />
          </ul>
        </div>
        <div>
          <SubLabel>Shopping and looks — stays on your device</SubLabel>
          <ul className="list-none space-y-2">
            <StorageKey name="goo-cart" purpose="your shopping cart (never sent to our servers)" />
            <StorageKey name="goo-recently-viewed" purpose="recently viewed products" />
            <StorageKey name="goo-recently-viewed-outfits" purpose="recently viewed outfits" />
            <StorageKey name="goo-guest-likes" purpose="likes while browsing as a guest; moved to your account when you sign in, then emptied" />
            <StorageKey name="goo-likes:<account id>" purpose="a copy of your account’s likes, used only when our server cannot be reached" />
            <StorageKey name="goo-wishlist-seen:<account id or guest>" purpose="which liked items you have already seen, so only new ones are marked as new" />
            <StorageKey name="goo-saved-outfits / goo-synced-looks" purpose="builder looks saved locally and sync markers" />
            <StorageKey name="goo-builder-draft" purpose="the pieces of your last unsaved look in the builder (only their ids), so the builder opens with it again; removed when you clear the look" />
            <StorageKey name="goo-onboarding:<account id>" purpose="whether you finished or skipped the welcome questions, so they are not shown again" />
          </ul>
        </div>
        <div>
          <SubLabel>Analytics session</SubLabel>
          <ul className="list-none space-y-2">
            <StorageKey name="goo_sid / goo_sid_ts" purpose="pseudonymous session id, rolling 30 minutes" />
            <StorageKey name="goo_country / goo_country_ts" purpose="your country code, cached 24 hours" />
            <StorageKey name="goo_auth_seen" purpose="the time of your last sign-in, so it is counted only once" />
          </ul>
        </div>
        <div>
          <SubLabel>Session storage</SubLabel>
          <ul className="list-none space-y-2">
            <StorageKey name="stylist_chat_v1" purpose="keeps your AI Stylist conversation while you move between pages; cleared when the tab closes" />
            <StorageKey name="goo-cart-opened" purpose="which stores from your cart you have already opened in this tab" />
            <StorageKey name="goo-chunk-reload" purpose="the time the page last reloaded itself after a site update, so it does so only once" />
            <StorageKey name="goo-browse-views" purpose="your last catalogue filters and scroll position, so the Back button returns you to the same place" />
          </ul>
        </div>
        <div>
          <SubLabel>Team only — not set for visitors</SubLabel>
          <ul className="list-none space-y-2">
            <StorageKey name="internal" purpose="shows the bug-report button to our team after opening a link with ?internal=true" />
            <StorageKey name="goo-admin-theme / goo-admin-lang / goo-admin-nav-order / goo-admin-nav-collapsed / goo-admin-help-<panel> / goo-collect-mode" purpose="layout preferences of our admin panel" />
          </ul>
        </div>
      </div>
    ),
  },
  {
    number: "5",
    title: "Third-Party Cookies After You Leave",
    content: (
      <div className="space-y-3">
        <P>
          Retailer links on Goo Fashion (&ldquo;Where to buy&rdquo;) route through affiliate networks such as
          Awin. After you click, the network and the retailer set their own cookies on their domains to
          attribute the referral. Those cookies are governed by their policies, not ours — we never see them.
        </P>
        <P>
          Payment pages are hosted by monobank, which applies its own cookies on its domain during checkout.
        </P>
      </div>
    ),
  },
  {
    number: "6",
    title: "Managing Cookies and Storage",
    content: (
      <div className="space-y-4">
        <P>
          Your analytics-cookie choice can be reviewed and changed right here — it applies immediately:
        </P>
        <CookieSettings />
        <P>
          You can also delete or block cookies and clear local storage in your browser settings at any time.
          Blocking essential cookies will sign you out and may break account features; clearing local storage
          resets your cart, likes and preferences on that device.
        </P>
        <P>
          For your broader rights over personal data, see &ldquo;Your Rights&rdquo; in our{" "}
          <Link href="/privacy" className="text-[var(--foreground)] link-underline">Privacy Policy</Link>.
        </P>
      </div>
    ),
  },
  {
    number: "7",
    title: "Changes to This Policy",
    content: (
      <P>
        We may update this Cookie Policy from time to time — for example if we add or remove a tool. The
        current version is always published on this page with its &ldquo;last updated&rdquo; date.
      </P>
    ),
  },
  {
    number: "8",
    title: "Contact Information",
    content: (
      <div className="space-y-1">
        <p className="text-sm font-medium text-[var(--foreground)] max-md:text-base">
          {OPERATOR.en.name}
        </p>
        <p className="text-sm text-[var(--foreground-muted)] leading-relaxed max-md:text-base max-md:leading-[1.6] max-md:text-[var(--foreground)]">
          {OPERATOR.en.city}
        </p>
        <p className="text-sm text-[var(--foreground-subtle)] leading-relaxed max-md:text-[15px] max-md:text-[var(--foreground-muted)]">
          {OPERATOR.en.addressNote}
        </p>
        <p className="text-sm text-[var(--foreground-subtle)] leading-relaxed max-md:text-[15px] max-md:text-[var(--foreground-muted)]">
          {OPERATOR.en.taxId}
        </p>
        <p className="text-sm text-[var(--foreground-muted)] leading-relaxed pt-1 max-md:text-base max-md:leading-[1.6] max-md:text-[var(--foreground)]">
          <a href="mailto:anything@goo-fashion.com" className="text-[var(--foreground)] link-underline max-md:py-3">
            anything@goo-fashion.com
          </a>
        </p>
      </div>
    ),
  },
];

const STRINGS_EN: CookieStrings = {
  kicker: "Legal",
  title: "Cookie Policy",
  // The date sitemap.xml gives this page: keep LEGAL_UPDATED in app/sitemap.ts in step.
  lastUpdated: "Last updated: December 14, 2026",
  introBeforeLink:
    "This Cookie Policy lists every cookie and browser-storage key Goo Fashion actually uses, what each one is for, and how you can control them. It supplements our",
  introLink: "Privacy Policy",
  introAfterLink: ".",
  operatorLabel: "Operator",
  operator: OPERATOR.en.name,
  websiteLabel: "Website",
  website: "goo-fashion.com",
  contactLabel: "Contact",
  contactEmail: "anything@goo-fashion.com",
  navPrivacy: "Privacy Policy",
  navTerms: "Terms & Conditions",
  navRefund: "Refund Policy",
  navHome: "Back to GOO",
};

function CookieDoc({ t, sections }: { t: CookieStrings; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen">
      <div className="max-w-[1440px] mx-auto px-5 md:px-12">
        <div className="pt-6 md:pt-24 pb-14 md:pb-32 max-w-2xl">

          {/* Header */}
          <div className="mb-8 md:mb-16 animate-fade-up">
            <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-3 max-md:hidden">
              {t.kicker}
            </p>
            <h1 className="text-5xl md:text-6xl font-black uppercase text-[var(--foreground)] mb-4 max-md:text-[28px] max-md:leading-[1.15] max-md:font-semibold max-md:normal-case max-md:mb-1.5">
              {t.title}
            </h1>
            {/* The date sitemap.xml gives this page: keep LEGAL_UPDATED in app/sitemap.ts in step. */}
            <p className="text-sm text-[var(--foreground-subtle)] max-md:text-[13px] max-md:text-[var(--foreground-muted)]">{t.lastUpdated}</p>
          </div>

          {/* Intro */}
          <div className="mb-8 pb-8 md:mb-16 md:pb-16 border-b border-[var(--border)]">
            <p className="text-base text-[var(--foreground-muted)] leading-relaxed max-md:leading-[1.6] max-md:text-[var(--foreground)]">
              {t.introBeforeLink}{" "}
              <Link href="/privacy" className="text-[var(--foreground)] link-underline">{t.introLink}</Link>{t.introAfterLink}
            </p>
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4 pt-6 border-t border-[var(--border)]">
              <div>
                <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] mb-1 max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]">{t.operatorLabel}</p>
                <p className="text-sm text-[var(--foreground-muted)] max-md:text-base max-md:text-[var(--foreground)]">{t.operator}</p>
              </div>
              <div>
                <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] mb-1 max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]">{t.websiteLabel}</p>
                <p className="text-sm text-[var(--foreground-muted)] max-md:text-base max-md:text-[var(--foreground)]">{t.website}</p>
              </div>
              <div>
                <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] mb-1 max-md:text-[13px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]">{t.contactLabel}</p>
                <a href={`mailto:${t.contactEmail}`} className="text-sm text-[var(--foreground-muted)] link-underline hover:text-[var(--foreground)] transition-colors max-md:text-base">
                  {t.contactEmail}
                </a>
              </div>
            </div>
          </div>

          {/* Sections */}
          <div className="space-y-8 md:space-y-12">
            {sections.map((section) => (
              <div key={section.number} className="grid grid-cols-[40px_1fr] gap-6 max-md:block">
                <div className="pt-0.5 max-md:hidden">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[var(--foreground-subtle)]">
                    {section.number.padStart(2, "0")}
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-medium text-[var(--foreground)] mb-4 max-md:text-[18px] max-md:font-semibold max-md:leading-snug max-md:mb-2.5">
                    <span className="md:hidden text-[var(--foreground-muted)]">{section.number} · </span>
                    {section.title}
                  </h2>
                  {section.content}
                </div>
              </div>
            ))}
          </div>

          {/* Footer nav */}
          <div className="mt-20 pt-10 border-t border-[var(--border)] flex flex-wrap gap-6 max-md:mt-12 max-md:pt-4 max-md:gap-x-5 max-md:gap-y-0">
            <Link href="/privacy" className="text-xs tracking-[0.12em] uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors link-underline max-md:text-[15px] max-md:normal-case max-md:tracking-normal max-md:py-3">
              {t.navPrivacy}
            </Link>
            <Link href="/terms" className="text-xs tracking-[0.12em] uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors link-underline max-md:text-[15px] max-md:normal-case max-md:tracking-normal max-md:py-3">
              {t.navTerms}
            </Link>
            <Link href="/refund" className="text-xs tracking-[0.12em] uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors link-underline max-md:text-[15px] max-md:normal-case max-md:tracking-normal max-md:py-3">
              {t.navRefund}
            </Link>
            <Link href="/" className="text-xs tracking-[0.12em] uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors link-underline max-md:text-[15px] max-md:normal-case max-md:tracking-normal max-md:py-3">
              {t.navHome}
            </Link>
          </div>

        </div>
      </div>
    </div>
  );
}

export default function CookiePage() {
  return <ByLocale en={<CookieDoc t={STRINGS_EN} sections={SECTIONS} />} uk={<CookieDoc t={STRINGS_UK} sections={SECTIONS_UK} />} />;
}
