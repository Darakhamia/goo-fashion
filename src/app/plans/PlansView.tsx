"use client";

import { Suspense, useCallback, useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "@/components/ui/Image";
import { IMAGE_MONTHLY_LIMITS, PLANS as PLAN_DEFS, STYLIST_DAILY_LIMITS, type PlanId } from "@/lib/plans";
import { defineDict } from "@/lib/i18n/locale";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { useAuth } from "@/lib/context/auth-context";
import { PLAN_CARDS_ID, riseOnView } from "./rise-on-view";

/*
 * /plans, mockup «Тарифы А» (G2-17, Давид 06.12): your limits on top in tiles
 * as wide as the plan cards, then the plans as open cards — every line says
 * what you actually get — an example outfit image, and questions.
 *
 * Only what the code counts is promised (G2-25): stylist messages a day
 * (STYLIST_DAILY_LIMITS) and outfit images a month (IMAGE_MONTHLY_LIMITS,
 * counted since migration 046). Speed, quality, memory and "exclusive styles"
 * were on the old page but nothing behind them differs by plan.
 */

type PaidPlan = "basic" | "pro" | "premium";
const PAID: PaidPlan[] = ["basic", "pro", "premium"];

export interface ExampleLook {
  id: string;
  name: string;
  imageUrl: string;
  pieces: { id: string; name: string; brand: string; imageUrl: string }[];
  total: number;
}

interface Usage {
  plan: PlanId;
  messages: { limit: number | null; used: number | null; resetsAt: string };
  images: { limit: number; used: number | null; resetsAt: string };
}

type Line = { title: string; text: string };

const uah = (n: number) => `${n.toLocaleString("uk-UA")} ₴`;
const msgLimit = (p: PaidPlan) => STYLIST_DAILY_LIMITS[p];
const imgLimit = (p: PaidPlan) => IMAGE_MONTHLY_LIMITS[p];

// ── Copy (EN default, UA by the visitor's choice) ─────────────────────────────

const DICT = defineDict({
  en: {
    pricing: "Pricing",
    title: "Choose your plan",
    subtitle: "The catalog and the outfit builder are free for everyone. A plan adds outfit images and more messages to the AI stylist.",
    // Headline price and the line under it. Charged in hryvnia, so the dollar
    // figure is approximate — "≈", as in the Ukrainian line and the FAQ.
    bigPrice: (x: { usd: number; uah: number }) => `≈\u00a0$${x.usd}`,
    unit: "/ mo",
    subPrice: (x: { usd: number; uah: number }) => `charged as ${uah(x.uah)} a month`,
    badge: { pro: "Most popular" } as Partial<Record<PaidPlan, string>>,
    cta: { basic: "Start Basic", pro: "Choose Pro", premium: "Go Premium" } as Record<PaidPlan, string>,
    current: "Your plan",
    manage: "Manage in profile",
    lines: (p: PaidPlan): Line[] => [
      {
        title: `${imgLimit(p)} outfit images a month`,
        text: "In the builder, turn a look into one picture: on a mannequin, as a flat lay or on your own photo. Unused images do not carry over.",
      },
      msgLimit(p) === null
        ? { title: "AI stylist with no daily limit", text: "Ask as much as you like. Only very fast typing gets a short pause." }
        : {
            title: `${msgLimit(p)} AI stylist messages a day`,
            text: "Ask what to wear — the stylist picks real pieces from the catalog. The count starts again every day at 00:00 UTC.",
          },
      { title: "Everything that is free", text: "Full catalog with shop links, the outfit builder and your saved looks." },
    ],
    chargeNote: "We charge in hryvnia through monobank. Dollar prices are for reference. Cancel any time in your profile.",
    // Limits tiles
    yourLimits: "Your limits",
    yourPlan: "Your plan",
    freePlan: "Free",
    planPrice: (label: string) => `${label} a month`,
    freePlanNote: "Catalog, builder and the stylist. Images come with a plan.",
    images: "Outfit images",
    messages: "Stylist messages",
    left: (limit: number) => `of ${limit} left`,
    noImages: "Not on Free",
    noImagesNote: "Basic and up",
    unlimited: "No limit",
    unlimitedNote: "No daily limit on Premium",
    monthNote: (date: string) => `This month · back on ${date}`,
    dayNote: "Today · starts again at 00:00 UTC",
    limitOnly: (limit: number) => `${limit}`,
    // Example
    example: "Example",
    exampleTitle: "What an outfit image is",
    exampleText: "You put a look together in the builder from real pieces. GOO draws them as one outfit — this is one made on GOO.",
    madeOf: (n: number) => `Made from ${n} pieces`,
    openLook: "Open this look",
    tryBuilder: "Try the builder",
    // FAQ
    questions: "Questions",
    goodToKnow: "Good to know",
    faq: [
      {
        q: "What do I get without a plan?",
        a: `The full catalog, the outfit builder, saved looks and ${STYLIST_DAILY_LIMITS.free} AI stylist messages a day. Outfit images need a plan.`,
      },
      {
        q: "What happens when my images run out?",
        a: "New images wait until the 1st of next month. The stylist and the catalog keep working. A higher plan raises the limit straight away — the images you have used still count.",
      },
      {
        q: "Can I cancel anytime?",
        a: "Yes — no contracts, no fees. Cancel in your profile. The plan stays until the end of the month you paid for.",
      },
      {
        q: "Do unused images or messages carry over?",
        a: "No. Images start again on the 1st of each month, stylist messages every day at 00:00 UTC.",
      },
      {
        q: "Why is the price in hryvnia?",
        a: "Payments go through monobank, which charges in hryvnia. Dollar prices are approximate.",
      },
    ],
    notSure: "Not sure which plan?",
    notSureText: "Start with Basic and switch to a higher plan any time.",
    startBasic: "Start Basic →",
  },
  uk: {
    pricing: "Тарифи",
    title: "Оберіть тариф",
    subtitle: "Каталог і конструктор образів безкоштовні для всіх. Тариф додає картинки образів і більше повідомлень AI-стилісту.",
    // Charged in hryvnia, so hryvnia leads; dollars stay as a reference.
    bigPrice: (x: { usd: number; uah: number }) => x.uah.toLocaleString("uk-UA"),
    unit: "₴ / міс",
    subPrice: (x: { usd: number; uah: number }) => `≈ $${x.usd} / міс`,
    badge: { pro: "Найпопулярніший" } as Partial<Record<PaidPlan, string>>,
    cta: { basic: "Почати з Basic", pro: "Обрати Pro", premium: "Перейти на Premium" } as Record<PaidPlan, string>,
    current: "Ваш тариф",
    manage: "Керувати в профілі",
    lines: (p: PaidPlan): Line[] => [
      {
        title: `${imgLimit(p)} картинок образів на місяць`,
        text: "У конструкторі образ стає однією картинкою: на манекені, викладкою або на вашому фото. Невикористані не переносяться.",
      },
      msgLimit(p) === null
        ? { title: "AI-стиліст без денного ліміту", text: "Питайте скільки завгодно. Лише дуже швидке листування отримує коротку паузу." }
        : {
            title: `${msgLimit(p)} повідомлень AI-стилісту на день`,
            text: "Питайте, що вдягти, — стиліст підбирає справжні речі з каталогу. Лічильник оновлюється щодня о 00:00 UTC.",
          },
      { title: "Усе, що безкоштовно", text: "Повний каталог із посиланнями на магазини, конструктор і збережені образи." },
    ],
    chargeNote: "Оплата в гривнях через monobank. Ціни в доларах — для орієнтиру. Скасувати можна будь-коли в профілі.",
    yourLimits: "Ваші ліміти",
    yourPlan: "Ваш тариф",
    freePlan: "Free",
    planPrice: (label: string) => `${label} на місяць`,
    freePlanNote: "Каталог, конструктор і стиліст. Картинки — з тарифом.",
    images: "Картинки образів",
    messages: "Повідомлення стилісту",
    left: (limit: number) => `з ${limit} лишилось`,
    noImages: "Немає на Free",
    noImagesNote: "Від Basic",
    unlimited: "Без ліміту",
    unlimitedNote: "На Premium без денного ліміту",
    monthNote: (date: string) => `Цього місяця · знову ${date}`,
    dayNote: "Сьогодні · знову о 00:00 UTC",
    limitOnly: (limit: number) => `${limit}`,
    example: "Приклад",
    exampleTitle: "Що таке картинка образу",
    exampleText: "Ви збираєте образ у конструкторі зі справжніх речей. GOO малює їх одним образом — ось такий зробили на GOO.",
    madeOf: (n: number) => `Зібрано з ${n} речей`,
    openLook: "Відкрити образ",
    tryBuilder: "Спробувати конструктор",
    questions: "Питання",
    goodToKnow: "Варто знати",
    faq: [
      {
        q: "Що я отримую без тарифу?",
        a: `Повний каталог, конструктор образів, збережені образи і ${STYLIST_DAILY_LIMITS.free} повідомлень AI-стилісту на день. Картинки образів — з тарифом.`,
      },
      {
        q: "Що буде, коли закінчаться картинки?",
        a: "Нові картинки чекають до 1-го числа наступного місяця. Стиліст і каталог працюють далі. Вищий тариф одразу піднімає ліміт — уже зроблені картинки теж рахуються.",
      },
      {
        q: "Чи можна скасувати будь-коли?",
        a: "Так — без контрактів і плати. Скасувати можна в профілі. Тариф діє до кінця оплаченого місяця.",
      },
      {
        q: "Чи переносяться невикористані картинки чи повідомлення?",
        a: "Ні. Картинки оновлюються 1-го числа кожного місяця, повідомлення стилісту — щодня о 00:00 UTC.",
      },
      {
        q: "Чому ціна в гривнях?",
        a: "Оплата йде через monobank, який списує гривні. Ціни в доларах — приблизні.",
      },
    ],
    notSure: "Не знаєте, який тариф обрати?",
    notSureText: "Почніть з Basic і переходьте на вищий будь-коли.",
    startBasic: "Почати з Basic →",
  },
});

// ── Small parts ───────────────────────────────────────────────────────────────

function Check({ onDark }: { onDark: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`max-md:w-[15px] max-md:h-[15px] ${onDark ? "text-[var(--foreground)] md:text-[var(--background)]" : "text-[var(--foreground)]"}`}>
      <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        className="w-full min-h-14 md:min-h-0 flex items-center justify-between py-3 md:py-5 text-left gap-3 md:gap-6"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="text-[15px] md:text-sm text-[var(--foreground)]">{q}</span>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`shrink-0 max-md:w-4 max-md:h-4 text-[var(--foreground-muted)] transition-transform duration-300 ${open ? "rotate-180" : ""}`}>
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="overflow-hidden transition-[max-height] duration-300 ease-in-out" style={{ maxHeight: open ? "220px" : "0px" }}>
        <p className="pb-4 md:pb-5 text-[14px] md:text-sm text-[var(--foreground-muted)] leading-relaxed max-w-xl">{a}</p>
      </div>
    </div>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="px-1 mb-3 md:px-0 md:text-center md:mb-10">
      <p className="hidden md:block font-mono text-[10px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-3">{eyebrow}</p>
      {/* Desktop keeps the -0.015em the size rule gave text-3xl (§12.13). */}
      <h2 className="text-[20px] font-semibold tracking-[-0.01em] md:text-4xl md:font-bold md:uppercase md:tracking-[-0.015em] text-[var(--foreground)]">{title}</h2>
    </div>
  );
}

// ── Limits tiles ──────────────────────────────────────────────────────────────

const TILE = "rounded-[20px] md:rounded-2xl bg-[var(--surface)] p-[18px] md:p-8 flex flex-col min-h-[132px] md:min-h-[196px]";

function Meter({ used, limit }: { used: number; limit: number }) {
  const left = Math.max(0, limit - used);
  const pct = limit > 0 ? Math.min(100, (left / limit) * 100) : 0;
  return (
    <div className="h-1.5 rounded-full bg-[var(--fg-overlay-08)] overflow-hidden mt-3 md:mt-5" role="presentation">
      <div className="h-full rounded-full bg-[var(--foreground)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

function BigNumber({ value, unit }: { value: string; unit?: string }) {
  return (
    <div className="flex items-baseline gap-1.5 mt-auto pt-3">
      <span className="text-[38px] font-bold tracking-[-0.03em] md:text-5xl md:font-black md:tracking-[-0.022em] leading-none text-[var(--foreground)]">{value}</span>
      {unit && <span className="text-[14px] md:text-sm text-[var(--foreground-muted)]">{unit}</span>}
    </div>
  );
}

function TileLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-medium text-[var(--foreground-muted)] md:font-mono md:text-[10px] md:tracking-[0.2em] md:uppercase md:text-[var(--foreground-subtle)]">{children}</p>;
}

function LimitsTiles({ usage, pricesUah }: { usage: Usage; pricesUah: Record<PaidPlan, number> }) {
  const t = useDict(DICT);
  const { locale } = useLocale();
  const paid = usage.plan !== "free" ? (usage.plan as PaidPlan) : null;
  const resetDate = new Date(usage.images.resetsAt).toLocaleDateString(locale === "uk" ? "uk-UA" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

  const img = usage.images;
  const msg = usage.messages;

  return (
    <section aria-label={t.yourLimits} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-5 mb-2.5 md:mb-5">
      {/* Plan */}
      <div className={TILE}>
        <TileLabel>{t.yourPlan}</TileLabel>
        <BigNumber value={paid ? PLAN_DEFS[paid].name : t.freePlan} />
        <p className="text-[13px] md:text-xs text-[var(--foreground-muted)] mt-2">
          {paid ? (
            <>
              {t.planPrice(uah(pricesUah[paid]))} ·{" "}
              <Link href="/profile" className="text-[var(--foreground)] underline underline-offset-4 hover:opacity-70 transition-opacity">{t.manage}</Link>
            </>
          ) : t.freePlanNote}
        </p>
      </div>

      {/* Outfit images this month */}
      <div className={TILE}>
        <TileLabel>{t.images}</TileLabel>
        {img.limit > 0 ? (
          <>
            {img.used !== null
              ? <BigNumber value={String(Math.max(0, img.limit - img.used))} unit={t.left(img.limit)} />
              : <BigNumber value={t.limitOnly(img.limit)} />}
            {img.used !== null && <Meter used={img.used} limit={img.limit} />}
            <p className="text-[13px] md:text-xs text-[var(--foreground-muted)] mt-2">{t.monthNote(resetDate)}</p>
          </>
        ) : (
          <>
            <BigNumber value="0" unit={t.noImages} />
            <p className="text-[13px] md:text-xs text-[var(--foreground-muted)] mt-2">{t.noImagesNote}</p>
          </>
        )}
      </div>

      {/* Stylist messages today */}
      <div className={TILE}>
        <TileLabel>{t.messages}</TileLabel>
        {msg.limit === null ? (
          <>
            <BigNumber value={t.unlimited} />
            <p className="text-[13px] md:text-xs text-[var(--foreground-muted)] mt-2">{t.unlimitedNote}</p>
          </>
        ) : (
          <>
            {msg.used !== null
              ? <BigNumber value={String(Math.max(0, msg.limit - msg.used))} unit={t.left(msg.limit)} />
              : <BigNumber value={t.limitOnly(msg.limit)} />}
            {msg.used !== null && <Meter used={msg.used} limit={msg.limit} />}
            <p className="text-[13px] md:text-xs text-[var(--foreground-muted)] mt-2">{t.dayNote}</p>
          </>
        )}
      </div>
    </section>
  );
}

function LimitsSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-5 mb-2.5 md:mb-5">
      {[0, 1, 2].map((i) => <div key={i} className={`${TILE} animate-pulse`} />)}
    </div>
  );
}

/**
 * Signed in: fetch what is left. Signed out: nothing (the page is for choosing).
 * The answer is kept with the user it belongs to, so after a sign-out or a
 * switch to another account in this tab the old numbers are never shown.
 */
function useUsage(): { usage: Usage | null; loading: boolean } {
  const { isLoggedIn, user } = useAuth();
  const userId = isLoggedIn ? user?.id ?? null : null;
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

// ── Page ──────────────────────────────────────────────────────────────────────

// Pro is highlighted unless the link says otherwise: the upgrade prompt sends
// people to /plans?highlight=<plan> for the plan the feature actually needs.
const DEFAULT_HIGHLIGHT: PaidPlan = "pro";

function PlansContent({ highlightId, quiet, pricesUah, example }: { highlightId: PaidPlan; quiet: boolean; pricesUah: Record<PaidPlan, number>; example: ExampleLook | null }) {
  const router = useRouter();
  const t = useDict(DICT);
  const { usage, loading } = useUsage();
  const currentPlan = usage?.plan ?? null;

  const price = (p: PaidPlan) => ({ usd: PLAN_DEFS[p].price, uah: pricesUah[p] });

  // Cards below the first screen wait until scrolled to (rise-on-view.ts).
  // On a full load page.tsx's inline script has already done this.
  useLayoutEffect(() => { riseOnView(document.getElementById(PLAN_CARDS_ID)); }, []);

  return (
    <div className="min-h-screen">
      <div className="max-w-[1100px] mx-auto px-3 md:px-12">

        {/* ── Header ── Phones: a calm left-aligned title (§12.1). */}
        <div className="px-1 pt-5 mb-5 md:px-0 md:pt-24 md:mb-16 md:text-center animate-fade-up-painted">
          <p className="hidden md:block font-mono text-[10px] tracking-[0.22em] uppercase text-[var(--foreground-subtle)] mb-4">{t.pricing}</p>
          {/* Desktop keeps the -0.022em the size rule gave text-5xl (§12.13). */}
          <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] md:text-6xl md:leading-[1.05] md:font-black md:uppercase md:tracking-[-0.022em] text-[var(--foreground)] mb-2 md:mb-5">
            {t.title}
          </h1>
          <p className="text-[15px] leading-[1.45] md:text-sm md:leading-relaxed text-[var(--foreground-muted)] max-w-md md:mx-auto">{t.subtitle}</p>
        </div>

        {/* ── Your limits ── as wide as the plan cards below (Давид 06.12). */}
        {usage ? <LimitsTiles usage={usage} pricesUah={pricesUah} /> : loading ? <LimitsSkeleton /> : null}

        {/* ── Plan cards ── */}
        {/* The cards rise in with a CSS animation, 0.1 s apart: those on the
            first screen from the first paint, the rest when scrolled to
            (rise-on-view.ts). framer-motion's entrance started them all at
            opacity 0 and showed them only once the page's JavaScript had run
            (G2-122). */}
        <div id={PLAN_CARDS_ID} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-5">
          {PAID.map((id) => {
            const highlighted = id === highlightId;
            const isCurrent = currentPlan === id;
            const badge = isCurrent ? t.current : t.badge[id];
            return (
              <div
                key={id}
                style={{ animationDelay: `${PAID.indexOf(id) * 100}ms` }}
                // Phones: every card is a plaque; the highlighted one gets a ring
                // rather than the desktop's dark fill.
                className={`animate-plan-card flex flex-col p-[18px] md:p-10 relative rounded-[20px] md:rounded-2xl bg-[var(--surface)] md:border ${quiet ? "" : "transition-colors duration-200 "}${
                  highlighted
                    ? "shadow-[inset_0_0_0_1.5px_var(--foreground)] md:bg-[var(--foreground)] md:border-[var(--foreground)] md:shadow-lg"
                    : "md:bg-[var(--background)] md:border-[var(--border)] md:hover:border-[var(--foreground-muted)]"
                }`}
              >
                {badge && (
                  <div className="absolute top-[18px] right-[18px] md:top-6 md:right-6">
                    <span className={`h-[26px] flex items-center text-[12px] font-semibold bg-[var(--foreground)] text-[var(--background)] md:h-auto md:inline md:font-mono md:text-[8px] md:tracking-[0.18em] md:uppercase md:text-[var(--foreground)] md:bg-[var(--background)] px-2.5 md:py-1 rounded-full ${
                      highlighted ? "" : "md:border md:border-[var(--border)]"
                    }`}>
                      {badge}
                    </span>
                  </div>
                )}

                <p className={`text-[16px] max-md:leading-[26px] font-semibold mb-2.5 text-[var(--foreground)] md:font-mono md:text-[10px] md:tracking-[0.2em] md:uppercase md:font-medium md:mb-3 ${
                  highlighted ? "md:text-[var(--fg-on-dark-60)]" : "md:text-[var(--foreground-subtle)]"
                }`}>
                  {PLAN_DEFS[id].name}
                </p>

                {/* Price */}
                <div className="mb-4 md:mb-8 md:pb-8 md:border-b md:border-current/10">
                  <div className="flex items-baseline gap-1 md:items-end md:gap-1.5">
                    {/* Desktop keeps the -0.022em the size rule gave text-6xl (§12.13). */}
                    <span className={`text-[38px] font-bold tracking-[-0.03em] md:text-6xl md:font-black md:tracking-[-0.022em] leading-none ${highlighted ? "text-[var(--foreground)] md:text-[var(--background)]" : "text-[var(--foreground)]"}`}>
                      {t.bigPrice(price(id))}
                    </span>
                    <span className={`text-[15px] md:text-sm md:mb-1 ${highlighted ? "text-[var(--foreground-muted)] md:text-[var(--fg-on-dark-60)]" : "text-[var(--foreground-muted)]"}`}>{t.unit}</span>
                  </div>
                  <p className={`text-[13px] mt-1 md:text-xs md:mt-2 ${highlighted ? "text-[var(--foreground-muted)] md:text-[var(--fg-on-dark-60)]" : "text-[var(--foreground-muted)]"}`}>
                    {t.subPrice(price(id))}
                  </p>
                </div>

                {/* What you get — open, every line explained (mockup А). */}
                <ul className="space-y-3 md:space-y-5 flex-1 mb-5 md:mb-10">
                  {t.lines(id).map((line) => (
                    <li key={line.title} className="flex items-start gap-2.5 md:gap-3">
                      <span className="mt-[3px] md:mt-1 shrink-0 flex"><Check onDark={highlighted} /></span>
                      <span>
                        <span className={`block text-[15px] font-medium leading-snug md:text-sm ${highlighted ? "text-[var(--foreground)] md:text-[var(--background)]" : "text-[var(--foreground)]"}`}>{line.title}</span>
                        <span className={`block mt-0.5 text-[13px] leading-snug md:text-xs md:leading-relaxed md:mt-1 ${highlighted ? "text-[var(--foreground-muted)] md:text-[var(--fg-on-dark-60)]" : "text-[var(--foreground-muted)]"}`}>{line.text}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={() => router.push(isCurrent ? "/profile" : `/subscribe?plan=${id}`)}
                  // Phones: the highlighted plan's pill is the one primary on the card list.
                  className={`h-12 rounded-full text-[15px] font-semibold md:h-auto md:py-4 md:rounded-xl md:font-mono md:text-[10px] md:tracking-[0.14em] md:uppercase md:font-medium px-6 text-center transition-[color,background-color,border-color,opacity] duration-200 hover:opacity-80 cursor-pointer ${
                    highlighted
                      ? "bg-[var(--foreground)] text-[var(--background)] md:bg-[var(--background)] md:text-[var(--foreground)]"
                      : "bg-[var(--fg-overlay-08)] text-[var(--foreground)] md:bg-transparent md:border md:border-[var(--border-strong)] md:hover:bg-[var(--surface)]"
                  }`}
                >
                  {isCurrent ? t.manage : t.cta[id]}
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-3 md:mt-6 mb-9 md:mb-24 px-1 md:px-0 md:text-center text-[12px] md:text-xs leading-relaxed text-[var(--foreground-muted)]">{t.chargeNote}</p>

        {/* ── Example outfit image ── */}
        {example && (
          <section className="mb-9 md:mb-24">
            <SectionTitle eyebrow={t.example} title={t.exampleTitle} />
            <div className="rounded-[20px] md:rounded-2xl bg-[var(--surface)] md:bg-transparent md:border md:border-[var(--border)] overflow-hidden grid md:grid-cols-2">
              <Link href={`/outfit/${example.id}`} className="relative block aspect-[4/5] bg-[var(--surface)]">
                <Image src={example.imageUrl} alt={example.name} fill className="object-cover" sizes="(max-width: 768px) 100vw, 550px" />
              </Link>
              <div className="p-[18px] md:p-10 flex flex-col">
                <p className="text-[15px] md:text-sm leading-relaxed text-[var(--foreground-muted)]">{t.exampleText}</p>
                <p className="mt-5 md:mt-8 text-[16px] md:text-lg font-semibold text-[var(--foreground)]">{example.name}</p>
                <p className="mt-1 text-[13px] md:text-xs text-[var(--foreground-muted)]">{t.madeOf(example.total)}</p>
                {example.pieces.length > 0 && (
                  <ul className="mt-4 grid grid-cols-4 gap-2 md:gap-3">
                    {example.pieces.map((p) => (
                      <li key={p.id}>
                        <Link href={`/product/${p.id}`} className="block relative aspect-[3/4] rounded-xl overflow-hidden bg-[var(--background)] md:bg-[var(--surface)]" title={`${p.brand} — ${p.name}`}>
                          <Image src={p.imageUrl} alt={`${p.brand} ${p.name}`} fill className="object-cover" sizes="120px" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-6 md:mt-auto md:pt-8 flex flex-wrap gap-2.5 md:gap-3">
                  <Link href="/builder" className="h-12 md:h-auto px-6 md:px-8 md:py-4 rounded-full md:rounded-xl flex items-center justify-center text-[15px] font-semibold md:text-xs md:tracking-[0.14em] md:uppercase md:font-medium text-[var(--background)] bg-[var(--foreground)] hover:opacity-80 transition-opacity duration-200">
                    {t.tryBuilder}
                  </Link>
                  <Link href={`/outfit/${example.id}`} className="h-12 md:h-auto px-6 md:px-8 md:py-4 rounded-full md:rounded-xl flex items-center justify-center text-[15px] font-semibold md:text-xs md:tracking-[0.14em] md:uppercase md:font-medium text-[var(--foreground)] bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] md:hover:border-[var(--foreground)] transition-colors duration-200">
                    {t.openLook}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── FAQ ── */}
        <div className="mb-7 md:mb-24 max-w-2xl mx-auto">
          <SectionTitle eyebrow={t.questions} title={t.goodToKnow} />
          {/* Phones: an accordion of rows on one plaque (§12.11). */}
          <div className="rounded-2xl bg-[var(--surface)] md:bg-transparent md:border md:border-[var(--border)] overflow-hidden divide-y divide-[var(--border)]">
            {t.faq.map((item) => (
              <div key={item.q} className="px-4 md:px-6"><FaqItem q={item.q} a={item.a} /></div>
            ))}
          </div>
        </div>

        {/* ── Bottom CTA ── hidden for someone already on a plan. */}
        {!currentPlan || currentPlan === "free" ? (
          <div className="mb-8 md:mb-20 text-center rounded-[20px] bg-[var(--surface)] px-[18px] py-[22px] md:rounded-none md:bg-transparent md:p-0">
            <p className="text-[18px] font-semibold mb-1.5 md:text-3xl md:font-bold md:mb-3 text-[var(--foreground)]">{t.notSure}</p>
            <p className="text-[14px] md:text-sm text-[var(--foreground-muted)] mb-4 md:mb-8">{t.notSureText}</p>
            <button
              onClick={() => router.push("/subscribe?plan=basic")}
              className="h-[46px] px-[22px] rounded-full text-[15px] font-semibold md:h-auto md:px-8 md:py-4 md:rounded-xl md:font-mono md:text-[10px] md:tracking-[0.14em] md:uppercase md:font-medium text-[var(--background)] bg-[var(--foreground)] hover:opacity-80 transition-opacity duration-200 cursor-pointer"
            >
              {t.startBasic}
            </button>
          </div>
        ) : <div className="mb-8 md:mb-20" />}
      </div>
    </div>
  );
}

/**
 * Reads ?highlight= for the page. It sits in its own Suspense boundary with
 * nothing as the fallback: useSearchParams in a page that is built ahead of
 * time makes React drop the boundary's server HTML and draw it again in the
 * browser. When that boundary held the whole page, the title, the plans and
 * their text were painted a second time at hydration, and that late paint was
 * the phone LCP (3.3–3.6 s, G2-122). Now only this empty reader is redrawn.
 *
 * A layout effect, so after a move inside the site the right card is set
 * before the first paint, never Pro first.
 */
function HighlightFromUrl({ onChange }: { onChange: (plan: PaidPlan) => void }) {
  const highlight = useSearchParams().get("highlight");
  useLayoutEffect(() => {
    onChange(PAID.find((p) => p === highlight) ?? DEFAULT_HIGHLIGHT);
  }, [highlight, onChange]);
  return null;
}

export function PlansView(props: { pricesUah: Record<PaidPlan, number>; example: ExampleLook | null }) {
  // `quiet`: the card colours change without their 0.2 s transition, so a
  // highlight taken from the link jumps into place instead of flowing over
  // from Pro. Hover transitions come back two frames later.
  const [hl, setHl] = useState<{ id: PaidPlan; quiet: boolean }>({ id: DEFAULT_HIGHLIGHT, quiet: false });
  const onChange = useCallback((id: PaidPlan) => setHl((prev) => (prev.id === id ? prev : { id, quiet: true })), []);
  useEffect(() => {
    if (!hl.quiet) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setHl((prev) => ({ ...prev, quiet: false })));
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [hl]);
  return (
    <>
      <Suspense fallback={null}>
        <HighlightFromUrl onChange={onChange} />
      </Suspense>
      <PlansContent highlightId={hl.id} quiet={hl.quiet} {...props} />
    </>
  );
}
