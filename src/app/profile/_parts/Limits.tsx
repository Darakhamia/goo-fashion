"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IMAGE_MONTHLY_LIMITS, PLANS, STYLIST_DAILY_LIMITS, planPriceLabel, type PlanId } from "@/lib/plans";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { DICT } from "./dict";

/*
 * The limits on top of «My GOO» (G2-23, mockup «Мой GOO» А): plan, outfit
 * images left this month, stylist messages left today. Numbers come from
 * GET /api/user/usage (G2-25) — the same source as the tiles on /plans.
 */

export interface Usage {
  plan: PlanId;
  messages: { limit: number | null; used: number | null; resetsAt: string };
  images: { limit: number; used: number | null; resetsAt: string };
}

/**
 * What the signed-in user has left. The answer is kept with the user it was
 * asked for, so after switching accounts in this tab old numbers never show.
 */
export function useUsage(userId: string | null): { usage: Usage | null; loading: boolean } {
  const [answer, setAnswer] = useState<{ userId: string; usage: Usage | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    fetch("/api/user/usage", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Usage | null) => { if (alive) setAnswer({ userId, usage: j && j.plan ? j : null }); })
      .catch(() => { if (alive) setAnswer({ userId, usage: null }); });
    return () => { alive = false; };
  }, [userId]);

  const mine = answer && answer.userId === userId ? answer : null;
  return { usage: mine?.usage ?? null, loading: userId !== null && mine === null };
}

const TILE = "rounded-2xl bg-[var(--surface)] p-4 md:p-6 flex flex-col min-h-[124px] md:min-h-[168px]";

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-medium text-[var(--foreground-muted)]">{children}</p>;
}

function Big({ value, unit, name }: { value: string; unit?: string; name?: boolean }) {
  return (
    <div className="flex items-baseline gap-1.5 mt-auto pt-3 min-w-0">
      <span translate={name ? "no" : undefined} className="text-[32px] md:text-5xl font-bold md:font-black tracking-[-0.03em] leading-none text-[var(--foreground)] truncate">{value}</span>
      {unit && <span className="text-[13px] md:text-sm text-[var(--foreground-muted)] truncate">{unit}</span>}
    </div>
  );
}

function Meter({ used, limit }: { used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, (Math.max(0, limit - used) / limit) * 100) : 0;
  return (
    <div className="h-1.5 rounded-full bg-[var(--fg-overlay-08)] overflow-hidden mt-3" role="presentation">
      <div className="h-full rounded-full bg-[var(--foreground)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-[12px] md:text-[13px] text-[var(--foreground-muted)] mt-2">{children}</p>;
}

/** The usage API did not answer: show the plan's limits without the count. */
function limitsOnly(plan: PlanId): Usage {
  const now = new Date();
  return {
    plan,
    messages: { limit: STYLIST_DAILY_LIMITS[plan], used: null, resetsAt: now.toISOString() },
    images: { limit: IMAGE_MONTHLY_LIMITS[plan], used: null, resetsAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString() },
  };
}

export function LimitsTiles({ usage: answer, loading, fallbackPlan }: { usage: Usage | null; loading: boolean; fallbackPlan: PlanId }) {
  const usage = answer ?? (loading ? null : limitsOnly(fallbackPlan));
  const t = useDict(DICT);
  const { locale } = useLocale();
  const plan = usage?.plan ?? fallbackPlan;
  const paid = plan !== "free";
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "uk" ? "uk-UA" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

  const img = usage?.images;
  const msg = usage?.messages;

  return (
    <section aria-label={t.yourLimits} className="grid grid-cols-2 md:grid-cols-3 gap-2.5 md:gap-4">
      <div className={`${TILE} col-span-2 md:col-span-1`}>
        <Label>{t.yourPlan}</Label>
        {/* The plan's name stays as it is (Free, Basic, Pro, Premium). */}
        <Big value={paid ? PLANS[plan].name : t.freePlan} name />
        <div className="flex items-center justify-between gap-3 mt-2">
          <p className="text-[12px] md:text-[13px] text-[var(--foreground-muted)] truncate">
            {paid ? t.perMonth(planPriceLabel(plan)) : t.freeTileNote}
          </p>
          {plan !== "premium" && (
            <Link href="/plans" className="relative shrink-0 text-[13px] font-semibold text-[var(--foreground)] underline underline-offset-4 hover:opacity-70 transition-opacity after:absolute after:-inset-3">
              {paid ? t.upgrade : t.seePlans}
            </Link>
          )}
        </div>
      </div>

      <div className={TILE}>
        <Label>{t.images}</Label>
        {!img ? (
          <div className="mt-auto h-8 w-16 rounded-lg bg-[var(--fg-overlay-08)] animate-pulse" aria-hidden="true" />
        ) : img.limit > 0 ? (
          <>
            <Big value={String(img.used !== null ? Math.max(0, img.limit - img.used) : img.limit)} unit={img.used !== null ? t.left(img.limit) : undefined} />
            {img.used !== null && <Meter used={img.used} limit={img.limit} />}
            <Note>{t.monthNote(fmtDate(img.resetsAt))}</Note>
          </>
        ) : (
          <>
            <Big value="0" unit={t.noImages} />
            <Note>{t.fromBasic}</Note>
          </>
        )}
      </div>

      <div className={TILE}>
        <Label>{t.messages}</Label>
        {!msg ? (
          <div className="mt-auto h-8 w-16 rounded-lg bg-[var(--fg-overlay-08)] animate-pulse" aria-hidden="true" />
        ) : msg.limit === null ? (
          <>
            <Big value={t.unlimited} />
            <Note>{t.unlimitedNote}</Note>
          </>
        ) : (
          <>
            <Big value={String(msg.used !== null ? Math.max(0, msg.limit - msg.used) : msg.limit)} unit={msg.used !== null ? t.left(msg.limit) : undefined} />
            {msg.used !== null && <Meter used={msg.used} limit={msg.limit} />}
            <Note>{t.dayNote}</Note>
          </>
        )}
      </div>
    </section>
  );
}
