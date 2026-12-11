"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/context/auth-context";
import { useTheme, type ThemePreference } from "@/lib/context/theme-context";
import { useCurrency, CURRENCIES, type CurrencyCode } from "@/lib/context/currency-context";
import { useDict, useLocale } from "@/lib/context/locale-context";
import type { Locale } from "@/lib/i18n/locale";
import { PLANS, planPriceDual, type PlanId } from "@/lib/plans";
import { DICT, PLAQUE, PRIMARY, ROW, ROW_DIVIDER, SOFT } from "./dict";

/*
 * «Plan» and «Settings» on «My GOO» (G2-23). The plan block lost the feature
 * list with ticks: it promised «Stylist memory» and «Exclusive styles», which
 * no plan has (G2-25 took the same promises off /plans). What a plan gives is
 * on the limits tiles at the top and on /plans.
 */

interface BillingStatus {
  plan: PlanId;
  status: "pending" | "active" | "past_due" | "canceled";
  autoRenew: boolean;
  currentPeriodEnd: string | null;
  maskedPan: string | null;
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={`${id}-title`} className="text-[20px] md:text-2xl font-semibold tracking-[-0.015em] text-[var(--foreground)] mb-3 md:mb-4">{children}</h2>;
}

function Row({ label, value, first }: { label: string; value: React.ReactNode; first?: boolean }) {
  return (
    <div className={`${ROW} justify-between py-3 ${first ? "" : ROW_DIVIDER}`}>
      <span className="text-[15px] text-[var(--foreground-muted)] shrink-0">{label}</span>
      <span className="text-[15px] text-[var(--foreground)] text-right min-w-0 truncate">{value}</span>
    </div>
  );
}

export function PlanSection({ plan }: { plan: PlanId }) {
  const t = useDict(DICT);
  const { locale } = useLocale();
  const paid = plan !== "free";
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(paid);
  const [canceling, setCanceling] = useState(false);
  const [canceled, setCanceled] = useState(false);

  useEffect(() => {
    if (!paid) return;
    let alive = true;
    fetch("/api/billing/status")
      .then((r) => r.json().catch(() => ({})))
      .then((body: { subscription?: BillingStatus }) => {
        if (alive && body.subscription) {
          setBilling(body.subscription);
          setCanceled(!body.subscription.autoRenew);
        }
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [paid]);

  const date = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleDateString(locale === "uk" ? "uk-UA" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—";

  const cancel = async () => {
    if (canceling || canceled || !window.confirm(t.cancelConfirm)) return;
    setCanceling(true);
    try {
      const res = await fetch("/api/billing/cancel", { method: "POST" });
      if (res.ok) setCanceled(true);
    } finally {
      setCanceling(false);
    }
  };

  return (
    <section id="plan" aria-labelledby="plan-title" className="scroll-mt-28">
      <SectionTitle id="plan">{t.planTitle}</SectionTitle>
      <div className={`${PLAQUE} overflow-hidden`}>
        <div className={`${ROW} justify-between py-4`}>
          <div className="min-w-0">
            {/* The plan's name stays as it is (Basic, Pro, Premium). */}
            <p translate="no" className="text-[20px] font-semibold text-[var(--foreground)]">{PLANS[plan].name}</p>
            <p className="text-[13px] text-[var(--foreground-muted)] mt-0.5">{paid ? t.perMonthShort(planPriceDual(plan)) : t.freeForever}</p>
          </div>
        </div>
        {paid && (
          <>
            <Row label={canceled ? t.accessUntil : t.nextPayment} value={loading ? t.loading : date(billing?.currentPeriodEnd)} />
            <Row label={t.renews} value={canceled ? t.renewsOff : t.renewsMonthly} />
            <Row
              label={t.card}
              value={loading ? t.loading : billing?.maskedPan ? `•••• ${billing.maskedPan.slice(-4)} · monobank` : "monobank"}
            />
          </>
        )}
        <div className={`px-4 md:px-5 py-4 flex flex-col sm:flex-row gap-2 ${ROW_DIVIDER}`}>
          {paid ? (
            <>
              <Link href="/plans" className={`${SOFT} sm:flex-1`}>{t.changePlan}</Link>
              <button type="button" onClick={cancel} disabled={canceling || canceled} className={`${SOFT} sm:flex-1 text-[var(--foreground-muted)]`}>
                {canceled ? t.canceled : canceling ? t.canceling : t.cancel}
              </button>
            </>
          ) : (
            <Link href="/plans" className={`${PRIMARY} sm:flex-1`}>{t.seePlans}</Link>
          )}
        </div>
      </div>
      {paid && <p className="px-1 mt-3 text-[12px] md:text-[13px] leading-relaxed text-[var(--foreground-subtle)]">{t.billingNote}</p>}
    </section>
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────

function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { id: T; label: string; lang?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex p-[3px] rounded-xl bg-[var(--fg-overlay-08)] shrink-0">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            lang={o.lang}
            onClick={() => onChange(o.id)}
            // 38px pill; `after:` makes the target 44px.
            className={`relative h-[38px] px-4 rounded-[9px] text-[14px] after:absolute after:inset-x-0 after:-inset-y-[3px] transition-colors duration-200 ${
              on ? "bg-[var(--foreground)] text-[var(--background)] font-semibold" : "text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SettingsSection({ email }: { email: string }) {
  const t = useDict(DICT);
  const { logout } = useAuth();
  const { theme, setPreference } = useTheme();
  const { currency, setCurrency } = useCurrency();
  const { locale, setLocale } = useLocale();
  const info = CURRENCIES.find((c) => c.code === currency);
  // `theme` is what is on screen («system» resolved), so the switch never shows nothing picked.

  return (
    <section id="settings" aria-labelledby="settings-title" className="scroll-mt-28">
      <SectionTitle id="settings">{t.settingsTitle}</SectionTitle>
      <div className={`${PLAQUE} overflow-hidden`}>
        <div className={`${ROW} justify-between pr-2.5 md:pr-3`}>
          <span className="text-[15px] text-[var(--foreground)]">{t.appearance}</span>
          <Segmented<ThemePreference>
            label={t.appearance}
            value={theme}
            options={[{ id: "light", label: t.light }, { id: "dark", label: t.dark }]}
            onChange={setPreference}
          />
        </div>
        <div className={`${ROW} justify-between pr-2.5 md:pr-3 ${ROW_DIVIDER}`}>
          <span className="text-[15px] text-[var(--foreground)]">{t.language}</span>
          <Segmented<Locale>
            label={t.language}
            value={locale}
            options={[{ id: "en", label: "English", lang: "en" }, { id: "uk", label: "Українська", lang: "uk" }]}
            onChange={setLocale}
          />
        </div>
        {/* The row shows the choice; a native select over it opens the device's own picker. */}
        <label className={`relative ${ROW} ${ROW_DIVIDER} has-[:focus-visible]:shadow-[inset_0_0_0_2px_var(--border-strong)] cursor-pointer`}>
          <span className="flex-1 text-[15px] text-[var(--foreground)]">{t.currency}</span>
          <span className="text-[15px] text-[var(--foreground-muted)] truncate">{info ? `${t.currencyName(info.code, info.name)}, ${info.symbol}` : currency}</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--foreground-muted)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M6 9l6 6 6-6" /></svg>
          <select
            aria-label={t.currency}
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-base"
          >
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{t.currencyName(c.code, c.name)} ({c.symbol})</option>)}
          </select>
        </label>
        {email && <Row label={t.email} value={<span translate="no">{email}</span>} />}
      </div>
      <div className={`${PLAQUE} overflow-hidden mt-2.5 md:mt-3`}>
        <button type="button" onClick={logout} className={`${ROW} w-full text-[15px] text-[var(--foreground)] hover:opacity-70 transition-opacity`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 4h5v16h-5M10 16l4-4-4-4M14 12H4" />
          </svg>
          {t.signOut}
        </button>
      </div>
    </section>
  );
}
