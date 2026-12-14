"use client";

import Link from "next/link";
import { SignIn, SignUp, useClerk } from "@clerk/nextjs";
import { m } from "framer-motion";
import { useEffect } from "react";
import { useTheme } from "@/lib/context/theme-context";
import { useDict } from "@/lib/context/locale-context";
import { defineDict } from "@/lib/i18n/locale";
import { AUTH_VARS, ELEMENTS, PALETTES } from "./clerk-appearance";
import { setSignUpReasonLine } from "./clerk-localization";
import { releaseClerkUi } from "./clerk-ui-gate";

/**
 * Sign-in / sign-up, laid out as a page of this site rather than a Clerk card
 * dropped into an empty screen.
 *
 * The screen splits in two above `lg`: the left half is a monochrome gradient
 * panel carrying a short pitch for GOO, and the form sits in a right-hand
 * editorial column that shares one left edge with the wordmark and the legal
 * links. The panel comes first in the markup as well as on screen, so reading
 * order matches visual order; it holds no focusable element, so tab order still
 * lands in the form first. Below `lg` the panel is dropped and the column runs
 * full width — the same way every other decorative panel on the site behaves on
 * a phone.
 *
 * The Clerk theming — palettes and element classes — lives in
 * `clerk-appearance.ts`, shared with the sign-up window (G2-90).
 */

/**
 * The panel gradient. Monochrome on purpose — the site has no accent colour, so
 * depth comes from the overlay tokens, which already flip per theme: the same
 * stack reads as a soft light bloom on `#141414` and as a soft shadow on white.
 * It lives in `style` rather than a class because Tailwind arbitrary values do
 * not take a comma-separated stack of gradients; the values are still tokens.
 */
const PANEL_GRADIENT = [
  "linear-gradient(208deg, var(--fg-overlay-05) 0%, transparent 45%)",
  // Two blooms share the top-left corner — the outer edge of the screen, so the
  // panel darkens towards the seam and frames the form. The tight one compounds
  // over the wide one, taking the peak past what a single 8% token reaches.
  "radial-gradient(52% 38% at 12% 2%, var(--fg-overlay-08) 0%, transparent 62%)",
  "radial-gradient(120% 88% at 16% 4%, var(--fg-overlay-08) 0%, transparent 58%)",
  "radial-gradient(96% 74% at 94% 100%, var(--fg-overlay-08) 0%, transparent 62%)",
  "radial-gradient(62% 52% at 0% 94%, var(--fg-overlay-05) 0%, transparent 60%)",
  "var(--surface)",
].join(", ");

const PANEL_GRAIN = "radial-gradient(circle, var(--fg-overlay-05) 1px, transparent 1px)";

// Condensed from /about, so the two pages make the same promises in the same
// words — in both languages (G2-106). Clerk's form follows the same language
// through `clerk-localization.ts`.
const COPY = defineDict({
  en: {
    why: "Why GOO",
    headline: ["Style, simplified", "by intelligence."],
    lead: "One platform, one AI — everything you need to go from idea to outfit.",
    tagline: "Your personal AI stylist",
    back: "Back to GOO",
    terms: "Terms",
    privacy: "Privacy",
    pitch: [
      {
        number: "01",
        title: "Generate outfits with AI",
        body: "Describe a vibe — the AI composes a full look from real products.",
      },
      {
        number: "02",
        title: "Build it by hand",
        body: "Drag pieces from hundreds of brands into a single look in the builder.",
      },
      {
        number: "03",
        title: "See it before you buy",
        body: "An AI-drawn picture of the outfit, on a mannequin or as a flat-lay, in about a minute.",
      },
    ],
  },
  uk: {
    why: "Чому GOO",
    headline: ["Стиль, спрощений", "інтелектом."],
    lead: "Одна платформа, один AI — усе потрібне, щоб від ідеї дійти до готового образу.",
    tagline: "Ваш особистий AI-стиліст",
    back: "Назад до GOO",
    terms: "Умови",
    privacy: "Конфіденційність",
    pitch: [
      {
        number: "01",
        title: "Образи з AI",
        body: "Опишіть настрій — AI збере повний образ зі справжніх товарів.",
      },
      {
        number: "02",
        title: "Зберіть самі",
        body: "Перетягуйте речі від сотень брендів в один образ у конструкторі.",
      },
      {
        number: "03",
        title: "Побачте до покупки",
        body: "Картинка образу від AI — на манекені або розкладкою — приблизно за хвилину.",
      },
    ],
  },
});

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { theme } = useTheme();
  const clerk = useClerk();
  const t = useDict(COPY);

  // A "why" line set for the sign-up window (a like, "Save look") stays on
  // Clerk until it is cleared; this page asks for nothing in particular.
  useEffect(() => {
    void setSignUpReasonLine(clerk, undefined);
  }, [clerk]);

  // Clerk draws <SignIn>/<SignUp> only once its core is there, and a guest's
  // core is held back (G2-162): ask for it and the window code as the form
  // mounts. public/clerk-deferred.js already does on a cold /login or
  // /register; this covers arriving by a link inside the site.
  useEffect(() => releaseClerkUi(clerk), [clerk]);

  const appearance = {
    variables: {
      ...PALETTES[theme],
      fontFamily: "inherit",
      fontSize: "14px",
      // 12px = rounded-xl, the radius the rest of the site's controls sit on.
      borderRadius: "12px",
    },
    elements: ELEMENTS,
  };

  return (
    // `AUTH_VARS` pins the site's border tokens for Clerk's buttons (see
    // ELEMENTS): resolved here, they inherit past Clerk's own `--border`.
    <div className={`min-h-screen bg-[var(--background)] ${AUTH_VARS} lg:grid lg:grid-cols-2`}>
      {/* ── Gradient panel ──────────────────────────────────────────────────── */}
      <aside className="relative hidden overflow-hidden border-r border-[var(--border)] lg:sticky lg:top-0 lg:block lg:h-screen">
        <div aria-hidden className="absolute inset-0" style={{ background: PANEL_GRADIENT }} />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ backgroundImage: PANEL_GRAIN, backgroundSize: "22px 22px" }}
        />

        <div className="relative flex h-full flex-col px-12 py-12 xl:px-16">
          <p className="shrink-0 text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">
            {t.why}
          </p>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="flex flex-1 flex-col justify-center py-10"
          >
            <div className="max-w-[440px]">
              {/* A <p>, not a heading: Clerk already renders the page's h1 in the
                  card next to it, and this is brand copy, not page structure. */}
              <p className="text-4xl xl:text-5xl font-black uppercase leading-[1.05] text-[var(--foreground)]">
                {t.headline[0]}
                <br />
                {t.headline[1]}
              </p>
              <p className="mt-6 text-sm leading-relaxed text-[var(--foreground-muted)]">
                {t.lead}
              </p>

              <ul className="mt-10 border-t border-[var(--border)]">
                {t.pitch.map((item) => (
                  <li
                    key={item.number}
                    className="flex gap-5 border-b border-[var(--border)] py-5"
                  >
                    <span className="w-6 shrink-0 pt-0.5 text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">
                      {item.number}
                    </span>
                    <div>
                      <p className="text-[15px] font-semibold leading-snug text-[var(--foreground)]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-[var(--foreground-muted)]">
                        {item.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </m.div>
        </div>
      </aside>

      {/* ── Form column ─────────────────────────────────────────────────────── */}
      <div className="flex min-h-screen flex-col px-5 pt-2 pb-8 md:px-12 md:py-12">
        {/* One measure holds the wordmark, the form and the links on a single
            left edge, which is what makes the column read as a composed page
            instead of a card floating in the middle of the screen. */}
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col">
          {/* Wordmark and legal links are centred on the column, so they sit on
              the card's centre line. The form keeps its own left-aligned
              typography — Clerk's padding insets it evenly, so the two agree. */}
          {/* Phones: a top bar like the site header's on inner pages — a round
              back button on the left, the wordmark centred (mockup v2). The
              button goes home rather than back in history: after a Google
              round trip "back" would land on Google's own pages. */}
          <div className="shrink-0 text-center max-md:relative max-md:-mx-2 max-md:flex max-md:h-11 max-md:items-center max-md:justify-center">
            <Link
              href="/"
              aria-label={t.back}
              className="md:hidden absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition-colors hover:border-[var(--foreground)]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </Link>
            <Link
              href="/"
              // Verbatim from the header wordmark (Navigation.tsx:146-150) so the
              // mark is the same one on every other page; the colour is a token
              // here because the header computes it in JS against the hero.
              style={{ fontFamily: "var(--font-poppins), sans-serif", fontWeight: 800 }}
              className="max-md:relative max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-[9px] text-[17px] tracking-[0.16em] md:text-[22px] md:tracking-[0.18em] text-[var(--foreground)] hover:opacity-70 transition-opacity duration-200"
            >
              GOO
            </Link>
            {/* The panel carries the pitch on desktop; below `lg` it is gone, so
                one line of it stays behind under the wordmark — on tablets. Phones
                carry the pitch as three points under the form instead. */}
            <p className="mt-2 text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] max-md:hidden lg:hidden">
              {t.tagline}
            </p>
          </div>

          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
            // Phones: the form starts under the top bar instead of floating in
            // the middle; the points below take the bottom of the screen.
            className="flex flex-1 flex-col justify-center py-12 max-md:flex-none max-md:justify-start max-md:pt-10 max-md:pb-0"
          >
            {mode === "login" ? (
              <SignIn
                appearance={appearance}
                signUpUrl="/register"
                // `fallbackRedirectUrl`, not `redirectUrl`: the payment funnel arrives here
                // as `/login?redirect_url=/subscribe?plan=basic` and has to land back on
                // that page. A plain `redirectUrl` outranks the query parameter and would
                // drop every paying customer on the homepage instead.
                fallbackRedirectUrl="/"
              />
            ) : (
              // A new account goes on to the onboarding wizard (G2-24). Fallback
              // again: a sign-up from the payment funnel carries its own
              // `redirect_url` and lands on the checkout, not the wizard.
              <SignUp appearance={appearance} signInUrl="/login" fallbackRedirectUrl="/welcome" />
            )}
          </m.div>

          {/* Phones: the gradient panel's pitch, as three quiet points pinned
              to the bottom of the screen (mockup v2). */}
          <ul className="md:hidden mt-auto flex flex-col gap-3 pt-10">
            {t.pitch.map((item) => (
              <li key={item.number} className="flex gap-3">
                <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--foreground-muted)]" />
                <span>
                  <span className="block text-[14px] font-medium text-[var(--foreground)]">{item.title}</span>
                  <span className="mt-px block text-[13px] leading-[1.4] text-[var(--foreground-muted)]">{item.body}</span>
                </span>
              </li>
            ))}
          </ul>

          {/* Phones: plain words, and no "Back to GOO" — the top bar has it. */}
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)] max-md:mt-6 max-md:gap-x-5 max-md:text-[12px] max-md:normal-case max-md:tracking-normal max-md:text-[var(--foreground-muted)]">
            <Link href="/" className="hover:text-[var(--foreground)] transition-colors max-md:hidden">
              {t.back}
            </Link>
            <Link href="/terms" className="hover:text-[var(--foreground)] transition-colors max-md:-mx-2.5 max-md:px-2.5 max-md:py-[13px]">
              {t.terms}
            </Link>
            <Link href="/privacy" className="hover:text-[var(--foreground)] transition-colors max-md:-mx-2.5 max-md:px-2.5 max-md:py-[13px]">
              {t.privacy}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
