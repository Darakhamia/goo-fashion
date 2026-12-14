"use client";

import Link from "next/link";
import { defineDict } from "@/lib/i18n/locale";
import { useEffect } from "react";
import { useDict } from "@/lib/context/locale-context";
import { NOT_FOUND_TITLE } from "./not-found-title";

const dict = defineDict({
  en: {
    tab: NOT_FOUND_TITLE.en,
    title: "This page doesn't exist",
    text: "The look you're searching for may have been moved or removed. Let's get you back to something stylish.",
    home: "Back to home",
    browse: "Browse fashion",
  },
  uk: {
    tab: NOT_FOUND_TITLE.uk,
    title: "Такої сторінки немає",
    text: "Образ, який ви шукаєте, могли перемістити або видалити. Повернімося до чогось стильного.",
    home: "На головну",
    browse: "Дивитися каталог",
  },
});

// Client-side for the language switch (G2-84): the server renders English and
// the visitor's saved language takes over after load, as on every page. The
// tab title follows it (G2-173): the server's is English (not-found.tsx).
export default function NotFoundView() {
  const t = useDict(dict);
  useEffect(() => {
    const apply = () => {
      if (document.title !== t.tab) document.title = t.tab;
    };
    apply();
    // Next.js writes the server title into <head> after the page has started
    // (streamed metadata); put the visitor's language back when it does, as
    // the admin's AdminShell does.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [t.tab]);
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center bg-[var(--background)]">
      <p
        // Phones: a quiet 64px numeral in the strong-border tone (mockup v2).
        className="text-[64px] md:text-[120px] font-extrabold tracking-[0.08em] md:tracking-[0.18em] text-[var(--border-strong)] md:text-[var(--foreground)] leading-none"
        style={{ fontFamily: "var(--font-poppins), sans-serif" }}
      >
        404
      </p>
      <h1 className="mt-6 text-xl md:text-2xl font-semibold text-[var(--foreground)] max-md:mt-3 max-md:text-[22px]">
        {t.title}
      </h1>
      <p className="mt-3 max-w-md text-sm text-[var(--foreground-muted)] max-md:mt-2 max-md:text-[15px] max-md:leading-[1.5]">
        {t.text}
      </p>
      {/* Phones (mockup v2): one filled pill, the other action as plain text under it. */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 max-md:mt-6 max-md:flex-col max-md:gap-1.5">
        <Link
          href="/"
          className="px-6 py-3 rounded-full bg-[var(--foreground)] text-[var(--background)] text-sm font-semibold hover:opacity-80 transition-opacity max-md:inline-flex max-md:h-12 max-md:items-center max-md:py-0 max-md:text-[15px]"
        >
          {t.home}
        </Link>
        <Link
          href="/browse"
          className="px-6 py-3 rounded-full border border-[var(--foreground)]/20 text-[var(--foreground)] text-sm font-semibold hover:bg-[var(--foreground)]/5 transition-colors max-md:inline-flex max-md:h-11 max-md:items-center max-md:px-4 max-md:py-0 max-md:border-0 max-md:text-[15px] max-md:font-normal"
        >
          {t.browse}
        </Link>
      </div>
    </div>
  );
}
