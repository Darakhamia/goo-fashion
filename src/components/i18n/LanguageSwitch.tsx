"use client";

import { useLocale } from "@/lib/context/locale-context";
import type { Locale } from "@/lib/i18n/locale";

const OPTIONS: { id: Locale; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "uk", label: "UA" },
];

// Spoken names, in the language the page is in (G2-106): a Ukrainian page
// says «Англійська», not "English". The visible EN / UA stay as they are, and
// the spoken name starts with them («UA, Українська»): voice control users say
// what they see (WCAG 2.5.3, G2-119).
const NAMES: Record<Locale, { group: string; names: Record<Locale, string> }> = {
  en: { group: "Language", names: { en: "English", uk: "Ukrainian" } },
  uk: { group: "Мова", names: { en: "Англійська", uk: "Українська" } },
};

/**
 * EN / UA toggle — the segmented control of docs/wiki/design-system.md §5.8, without the
 * sliding pill: the footer and the profile can show it at the same time.
 * `touch` makes each option a 44px target for phone layouts (§12).
 */
export default function LanguageSwitch({ touch = false, className = "" }: { touch?: boolean; className?: string }) {
  const { locale, setLocale } = useLocale();
  const spoken = NAMES[locale];
  return (
    <div
      role="group"
      aria-label={spoken.group}
      className={`flex gap-0 bg-[var(--surface)] rounded-full p-1 border border-[var(--border)] w-fit ${className}`}
    >
      {OPTIONS.map((o) => {
        const active = locale === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            aria-label={`${o.label}, ${spoken.names[o.id]}`}
            onClick={() => setLocale(o.id)}
            className={`shrink-0 rounded-full font-medium uppercase transition-colors duration-200 ${
              touch ? "min-h-11 px-5 text-[12px] tracking-[0.14em]" : "px-4 py-1.5 text-[10px] tracking-[0.16em]"
            } ${
              active
                ? "bg-[var(--foreground)] text-[var(--background)]"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
