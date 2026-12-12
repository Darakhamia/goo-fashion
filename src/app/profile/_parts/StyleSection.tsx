"use client";

import { useEffect, useRef, useState } from "react";
import type { useUser } from "@clerk/nextjs";
import { useDict } from "@/lib/context/locale-context";
import { STYLE_KEYWORD_LIST } from "@/lib/style-keywords";
import {
  BODY_TYPES, BUDGET_OPTIONS, COLOR_PALETTE, MAX_COLORS, SIZE_KEYS,
  sanitizeStylePreferences, type StylePreferences,
} from "@/lib/style-profile";
import { LIFESTYLE_OPTIONS, StylistPersonalizationModal, type StylistPersonalization } from "@/components/stylist/StylistPersonalizationModal";
import { DICT, PLAQUE, PRIMARY, ROW, ROW_DIVIDER, SOFT } from "./dict";

/*
 * «My style» (G2-23). Two halves, both read by the AI stylist:
 *  - the four questions (StylistPersonalizationModal) → `stylistPersonalization`;
 *  - styles, colours, body type, budget and sizes → `stylePreferences`.
 *
 * Before G2-23 the second half was saved and never used. Now
 * /api/stylist/chat adds it to the prompt (lib/style-profile.ts). It saves by
 * itself a moment after a change — no «Save» button to forget.
 */

type ClerkUser = ReturnType<typeof useUser>["user"];
type SaveState = "idle" | "saving" | "saved" | "failed";

const SAVE_DELAY_MS = 700;

function Chip({ on, onClick, children, disabled }: { on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      disabled={disabled}
      // A 36px chip; `after:` stretches the target to 44px (design-system §12.10).
      className={`relative h-9 px-3.5 rounded-full text-[13px] after:absolute after:inset-x-0 after:-inset-y-1 transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed ${
        on ? "bg-[var(--foreground)] text-[var(--background)] font-semibold" : "bg-[var(--fg-overlay-08)] text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
      }`}
    >
      {children}
    </button>
  );
}

function Group({ title, aside, children, first }: { title: string; aside?: string; children: React.ReactNode; first?: boolean }) {
  return (
    <div className={`px-4 md:px-5 py-4 md:py-5 ${first ? "" : ROW_DIVIDER}`}>
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h3 className="text-[15px] font-medium text-[var(--foreground)]">{title}</h3>
        {aside && <span className="text-[13px] text-[var(--foreground-muted)]">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

export function StyleSection({ clerkUser, firstName }: { clerkUser: ClerkUser; firstName: string }) {
  const t = useDict(DICT);
  const meta = (clerkUser?.unsafeMetadata ?? {}) as { stylePreferences?: unknown; stylistPersonalization?: StylistPersonalization };

  const [personalization, setPersonalization] = useState<StylistPersonalization | null>(meta.stylistPersonalization ?? null);
  const [showModal, setShowModal] = useState(false);
  const [prefs, setPrefs] = useState<StylePreferences>(() => sanitizeStylePreferences(meta.stylePreferences));
  const [save, setSave] = useState<SaveState>("idle");
  const dirty = useRef(false);

  // Save a moment after the last change.
  useEffect(() => {
    if (!dirty.current || !clerkUser) return;
    const timer = setTimeout(async () => {
      setSave("saving");
      try {
        await clerkUser.update({ unsafeMetadata: { ...clerkUser.unsafeMetadata, stylePreferences: prefs } });
        setSave("saved");
      } catch {
        setSave("failed");
      }
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [prefs, clerkUser]);

  const change = (next: Partial<StylePreferences>) => {
    dirty.current = true;
    setSave("idle");
    setPrefs((p) => ({ ...p, ...next }));
  };

  const toggle = <T,>(list: T[], v: T, max = Infinity) =>
    list.includes(v) ? list.filter((x) => x !== v) : list.length < max ? [...list, v] : list;

  const savePersonalization = async (data: StylistPersonalization) => {
    if (!clerkUser) return;
    await clerkUser.update({ unsafeMetadata: { ...clerkUser.unsafeMetadata, stylistPersonalization: data } });
    setPersonalization(data);
  };

  const p = personalization;
  const answered = !!p && !!(p.nickname || p.styleGoals?.length || p.lifestyle || p.hardLimits);
  const lifestyle = p?.lifestyle ? t.lifestyle(p.lifestyle, LIFESTYLE_OPTIONS.find((o) => o.id === p.lifestyle)?.label ?? p.lifestyle) : "";
  const rows: [string, string][] = answered
    ? ([
        [t.rowName, p!.nickname ? `${p!.nickname}${p!.pronouns && p!.pronouns !== "Skip" ? ` (${t.pronouns(p!.pronouns)})` : ""}` : ""],
        [t.rowGoals, p!.styleGoals?.map(t.goal).join(", ") ?? ""],
        [t.rowLifestyle, lifestyle],
        [t.rowNever, p!.hardLimits ?? ""],
      ] as [string, string][]).filter(([, v]) => v)
    : [];

  return (
    <section id="style" aria-labelledby="style-title" className="scroll-mt-28">
      <h2 id="style-title" className="text-[20px] md:text-2xl font-semibold tracking-[-0.015em] text-[var(--foreground)] mb-3 md:mb-4">{t.nav.style}</h2>

      <div className="grid gap-2.5 md:gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start">
        {/* The four questions */}
        <div className={`${PLAQUE} overflow-hidden`}>
          <div className={`${ROW} py-3`}>
            <p className="flex-1 text-[15px] font-medium text-[var(--foreground)]">{t.stylistKnows}</p>
          </div>
          {rows.length > 0 ? (
            rows.map(([k, v]) => (
              <div key={k} className={`px-4 md:px-5 py-3 ${ROW_DIVIDER}`}>
                <p className="text-[13px] text-[var(--foreground-muted)]">{k}</p>
                <p className="text-[15px] text-[var(--foreground)] mt-0.5 break-words">{v}</p>
              </div>
            ))
          ) : (
            <p className={`px-4 md:px-5 py-3 text-[14px] text-[var(--foreground-muted)] ${ROW_DIVIDER}`}>{t.notAnswered}</p>
          )}
          <div className={`px-4 md:px-5 py-4 ${ROW_DIVIDER}`}>
            <button type="button" data-stylist-questions onClick={() => setShowModal(true)} className={`${answered ? SOFT : PRIMARY} w-full`}>
              {answered ? t.editAnswers : t.answer}
            </button>
          </div>
        </div>

        {/* Styles, colours, body type, budget, sizes */}
        <div className={`${PLAQUE} overflow-hidden`}>
          <Group title={t.styles} first>
            <div className="flex flex-wrap gap-2">
              {STYLE_KEYWORD_LIST.map((s) => (
                <Chip key={s} on={prefs.selectedStyles.includes(s)} onClick={() => change({ selectedStyles: toggle(prefs.selectedStyles, s) })}>
                  {t.styleName(s)}
                </Chip>
              ))}
            </div>
          </Group>

          <Group title={t.colours} aside={t.coloursCount(prefs.selectedColors.length, MAX_COLORS)}>
            <div className="grid grid-cols-8 gap-2 md:gap-3 max-w-[440px]">
              {COLOR_PALETTE.map((c) => {
                const on = prefs.selectedColors.includes(c.hex);
                const full = !on && prefs.selectedColors.length >= MAX_COLORS;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-pressed={on}
                    aria-label={t.colourName(c.name)}
                    title={t.colourName(c.name)}
                    disabled={full}
                    onClick={() => change({ selectedColors: toggle(prefs.selectedColors, c.hex, MAX_COLORS) })}
                    className={`relative aspect-square rounded-full shadow-[inset_0_0_0_1px_var(--border)] transition-[opacity,transform] duration-200 after:absolute after:-inset-1 disabled:opacity-30 disabled:cursor-not-allowed ${
                      on ? "ring-2 ring-offset-2 ring-[var(--foreground)] ring-offset-[var(--surface)]" : "hover:scale-105"
                    }`}
                    // The swatch is the colour it names: data, not interface colour.
                    style={{ backgroundColor: c.hex }}
                  >
                    {on && (
                      <svg className="absolute inset-0 m-auto" width="12" height="10" viewBox="0 0 12 10" fill="none" aria-hidden="true">
                        <path d="M1 5L4.5 8.5L11 1" stroke={c.light ? "#0A0A0A" : "#F0EEE8"} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </Group>

          <Group title={t.bodyType}>
            <div className="flex flex-wrap gap-2">
              {BODY_TYPES.map((b) => (
                <Chip key={b} on={prefs.bodyType === b} onClick={() => change({ bodyType: prefs.bodyType === b ? null : b })}>
                  {t.body[b]}
                </Chip>
              ))}
            </div>
          </Group>

          <Group title={t.budget}>
            <div role="radiogroup" aria-label={t.budget} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BUDGET_OPTIONS.map((b) => {
                const on = prefs.budget === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => change({ budget: on ? null : b.id })}
                    className={`min-h-14 px-3 py-2 rounded-xl text-left transition-colors duration-200 ${
                      on ? "bg-[var(--foreground)] text-[var(--background)]" : "bg-[var(--fg-overlay-08)] text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
                    }`}
                  >
                    <span className="block text-[14px] font-semibold">{t.budgetLabel[b.id]}</span>
                    <span className={`block text-[12px] ${on ? "opacity-70" : "text-[var(--foreground-muted)]"}`}>{b.range}</span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group title={t.sizes}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SIZE_KEYS.map((k) => (
                <label key={k} className="block">
                  <span className="block text-[13px] text-[var(--foreground-muted)] mb-1.5">{t.sizeLabel[k]}</span>
                  <input
                    type="text"
                    value={prefs.sizes[k]}
                    maxLength={16}
                    placeholder={t.sizePlaceholder[k]}
                    onChange={(e) => change({ sizes: { ...prefs.sizes, [k]: e.target.value } })}
                    // 16px, or iOS zooms the page on focus (design-system §12.1).
                    className="w-full h-12 rounded-xl bg-[var(--background)] border border-[var(--border)] px-3.5 text-base md:text-[15px] text-[var(--foreground)] placeholder-[var(--foreground-subtle)] focus:border-[var(--foreground)] transition-colors duration-200"
                  />
                </label>
              ))}
            </div>
          </Group>

          <div role="status" aria-live="polite">
            {save !== "idle" && (
              <p className={`px-4 md:px-5 py-3 text-[13px] ${ROW_DIVIDER} ${save === "failed" ? "text-[var(--foreground)] font-medium" : "text-[var(--foreground-muted)]"}`}>
                {save === "saving" ? t.saving : save === "failed" ? t.saveFailed : t.saved}
              </p>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <StylistPersonalizationModal
          initial={personalization}
          userName={firstName}
          onClose={() => setShowModal(false)}
          onSave={async (data) => {
            await savePersonalization(data);
            setShowModal(false);
          }}
        />
      )}
    </section>
  );
}
