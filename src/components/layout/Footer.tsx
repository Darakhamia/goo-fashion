"use client";

import Link from "next/link";
import { categoryPath } from "@/lib/landing-paths";
import { defineDict } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";
import LanguageSwitch from "@/components/i18n/LanguageSwitch";

type FooterLink = { label: string; href: string };

// Landing pages linked from every page, so a crawler reaches the catalogue's
// category and brand pages from anywhere. Ids of the
// category tree's groups; keep to groups that have products — Dresses has
// none yet.
function shopLinks(t: FooterStrings): FooterLink[] {
  return [
    { label: t.outerwear, href: categoryPath("outerwear") },
    { label: t.tops, href: categoryPath("tops") },
    { label: t.bottoms, href: categoryPath("bottoms") },
    { label: t.footwear, href: categoryPath("footwear") },
    { label: t.accessories, href: categoryPath("accessories") },
    { label: t.allBrands, href: "/brands" },
  ];
}

// One page per feature (G2-27): "What GOO can do", named as on the pages.
// Own strings, not the pages' copy: that would put every page's text in each
// page's bundle.
function featureLinks(t: FooterStrings): FooterLink[] {
  return [
    { label: t.aiStylist, href: "/ai-stylist" },
    { label: t.lookBuilder, href: "/look-builder" },
    { label: t.lookImages, href: "/look-images" },
  ];
}

// One list for phones and desktops, so both name every page the same way
// (G2-80). Short labels: each group fits on a line or two on a phone
// (docs/wiki/design-system.md §12.13).
function footerLinks(t: FooterStrings): { group: string; links: FooterLink[] }[] {
  return [
    { group: t.shop, links: shopLinks(t) },
    { group: t.canDo, links: featureLinks(t) },
    { group: t.platform, links: [
      { label: t.browse,  href: "/browse" },
      { label: t.builder, href: "/builder" },
      { label: t.saved,   href: "/saved" },
      { label: t.plans,   href: "/plans" },
      { label: t.profile, href: "/profile" },
    ] },
    { group: t.company, links: [
      { label: t.journal,  href: "/blog" },
      { label: t.about,    href: "/about" },
      { label: t.contacts, href: "/contacts" },
    ] },
    { group: t.legal, links: [
      { label: t.privacy, href: "/privacy" },
      { label: t.terms,   href: "/terms" },
      { label: t.cookies, href: "/cookie" },
      { label: t.refunds, href: "/refund" },
      { label: t.sitemap, href: "/sitemap-page" },
    ] },
  ];
}

const DICT = defineDict({
  en: {
    tagline: "Your personal AI stylist. Curated outfits, premium fashion, one platform.",
    taglineShort: "Your personal AI stylist. Curated outfits, premium fashion.",
    rights: "All rights reserved.",
    aggregating: "Fashion from brands worldwide, in one place.",
    taxes: "Prices come from each store; the final price is on its site.",
    language: "Language",
    shop: "Shop", canDo: "What GOO can do", aiStylist: "AI stylist", lookBuilder: "Outfit builder", lookImages: "Outfit images", platform: "Platform", company: "Company", legal: "Legal",
    outerwear: "Outerwear", tops: "Tops", bottoms: "Bottoms", footwear: "Footwear", accessories: "Accessories", allBrands: "All brands",
    browse: "Browse", builder: "Builder", saved: "Saved", plans: "Plans", profile: "Profile",
    journal: "Journal", about: "About", contacts: "Contacts",
    privacy: "Privacy", terms: "Terms", cookies: "Cookies", refunds: "Refunds", sitemap: "Sitemap",
  },
  uk: {
    tagline: "Ваш персональний AI-стиліст. Добірки образів і преміальна мода на одній платформі.",
    taglineShort: "Ваш персональний AI-стиліст. Добірки образів і преміальна мода.",
    rights: "Усі права захищено.",
    aggregating: "Мода від брендів з усього світу в одному місці.",
    taxes: "Ціни беремо з магазинів; остаточна ціна — на сайті магазину.",
    language: "Мова",
    shop: "Одяг", canDo: "Що вміє GOO", aiStylist: "AI-стиліст", lookBuilder: "Конструктор образів", lookImages: "Картинки образів", platform: "Платформа", company: "Компанія", legal: "Правова інформація",
    outerwear: "Верхній одяг", tops: "Верх", bottoms: "Низ", footwear: "Взуття", accessories: "Аксесуари", allBrands: "Усі бренди",
    browse: "Каталог", builder: "Конструктор", saved: "Збережене", plans: "Тарифи", profile: "Профіль",
    journal: "Журнал", about: "Про нас", contacts: "Контакти",
    privacy: "Конфіденційність", terms: "Умови", cookies: "Cookie", refunds: "Повернення", sitemap: "Карта сайту",
  },
});
type FooterStrings = typeof DICT.en;

// The build's day and short commit, e.g. "v2026-12-10 · 1a2b3c4". Both are
// written into the bundle by next.config.ts; the commit is empty on a build
// without git or SOURCE_COMMIT, and then only the day is shown.
const BUILD_STAMP = [
  `v${process.env.GOO_BUILD_DATE ?? ""}`,
  (process.env.GOO_BUILD_COMMIT ?? "").slice(0, 7),
].filter((part) => part && part !== "v").join(" · ");

export default function Footer() {
  const t = useDict(DICT);
  return (
    <footer className="mt-8 md:mt-32 md:border-t md:border-[var(--border)] md:bg-[var(--surface)]">
      <div className="max-w-[1440px] mx-auto px-3 md:px-12 md:py-24">

        {/* Mobile layout: one plaque on the page, no full-width band (docs/wiki/design-system.md §12.13) */}
        <div className="md:hidden rounded-2xl bg-[var(--surface)] px-[18px] pt-5 pb-4">
          <Link
            href="/"
            style={{ fontFamily: "var(--font-poppins), sans-serif", fontWeight: 800 }}
            className="relative text-[17px] tracking-[0.16em] text-[var(--foreground)] hover:opacity-70 transition-opacity duration-200 after:absolute after:inset-x-0 after:-inset-y-[10px]"
          >
            GOO
          </Link>
          <p className="mt-1.5 text-[13px] leading-snug text-[var(--foreground-muted)]">
            {t.taglineShort}
          </p>

          {footerLinks(t).map(({ group, links }) => (
            <nav key={group} aria-label={group} className="mt-4">
              <p className="text-[12px] text-[var(--foreground-muted)]">{group}</p>
              <ul className="flex flex-wrap gap-x-[18px]">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="relative min-h-11 flex items-center text-[14px] text-[var(--foreground)] after:absolute after:-inset-x-[9px] after:inset-y-0">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[12px] text-[var(--foreground-muted)]">{t.language}</p>
            <LanguageSwitch touch />
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-[12px] text-[var(--foreground-muted)]">
            <p>© {new Date().getFullYear()} GOO. {t.rights}</p>
            <span className="text-[var(--foreground-subtle)]">{BUILD_STAMP}</span>
          </div>
        </div>

        {/* Desktop layout */}
        <div className="hidden md:block">
          <div className="grid grid-cols-7 gap-8">
            {/* Brand */}
            <div className="col-span-2">
              <Link
                href="/"
                className="text-3xl font-black tracking-[0.2em] text-[var(--foreground)] hover:opacity-70 transition-opacity duration-200"
              >
                GOO
              </Link>
              <p className="mt-4 text-sm text-[var(--foreground-muted)] leading-relaxed max-w-xs">
                {t.tagline}
              </p>
              <p className="mt-8 text-xs text-[var(--foreground-subtle)] tracking-[0.06em]">
                © {new Date().getFullYear()} GOO. {t.rights}
              </p>
            </div>

            {/* Links */}
            {footerLinks(t).map(({ group, links }) => (
              <div key={group}>
                <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] mb-5">
                  {group}
                </p>
                <ul className="flex flex-col gap-3">
                  {links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors duration-200"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Bottom bar */}
          <div className="mt-16 pt-8 border-t border-[var(--border)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <p className="text-xs text-[var(--foreground-subtle)] tracking-[0.06em]">
              {t.aggregating}
            </p>
            <div className="flex items-center gap-6">
              <span className="text-xs text-[var(--foreground-subtle)]">
                {t.taxes}
              </span>
              <LanguageSwitch />
              <span className="text-xs text-[var(--foreground-subtle)]">{BUILD_STAMP}</span>

            </div>
          </div>
        </div>

      </div>
    </footer>
  );
}
