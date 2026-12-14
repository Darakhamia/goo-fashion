"use client";

import { stylistIntent } from "@/components/stylist/preload";
import { useState } from "react";
import Link from "next/link";
import Image from "@/components/ui/Image";
import Price from "@/components/ui/Price";
import MoneyText, { useMoneyText } from "@/components/ui/MoneyText";
import { useCurrency } from "@/lib/context/currency-context";
import { shownTotal } from "@/lib/shown-total";
import { useDict } from "@/lib/context/locale-context";
import { useStylist } from "@/lib/context/stylist-context";
import { FEATURE_DICT, FEATURE_IDS, featurePath, type FeatureId } from "@/lib/feature-pages";
import type { ExamplePiece, FeatureExample } from "@/lib/server/feature-example";

/*
 * One feature page (G2-27, mockup «Страницы функций А», Давид 06.12): the text
 * on the left and a live example on the right — on phones the example comes
 * under the text. Then how it works in three steps, questions, and the other
 * features. Same recipes as /plans (G2-25): plaques on phones, bordered
 * cards on desktop, pill buttons on phones and 12px-rounded ones on desktop.
 */

type Dict = (typeof FEATURE_DICT)["en"];

const PRIMARY = "h-12 md:h-auto px-6 md:px-8 md:py-4 rounded-full md:rounded-xl inline-flex items-center justify-center text-[15px] font-semibold md:text-xs md:tracking-[0.14em] md:uppercase md:font-medium text-[var(--background)] bg-[var(--foreground)] hover:opacity-80 transition-opacity duration-200 cursor-pointer";
const SECONDARY = "h-12 md:h-auto px-6 md:px-8 md:py-4 rounded-full md:rounded-xl inline-flex items-center justify-center text-[15px] font-semibold md:text-xs md:tracking-[0.14em] md:uppercase md:font-medium text-[var(--foreground)] bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border)] md:hover:border-[var(--foreground)] transition-colors duration-200";
const CARD = "rounded-[20px] md:rounded-2xl bg-[var(--surface)] md:border md:border-[var(--border)]";

function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="max-md:w-[15px] max-md:h-[15px] text-[var(--foreground)]">
      <path d="M2 6L5 9L10 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        className="w-full min-h-14 md:min-h-0 flex items-center justify-between py-3 md:py-5 text-left gap-3 md:gap-6 cursor-pointer"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="text-[15px] md:text-sm text-[var(--foreground)]">{q}</span>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true" className={`shrink-0 max-md:w-4 max-md:h-4 text-[var(--foreground-muted)] transition-transform duration-300 ${open ? "rotate-180" : ""}`}>
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {/* Kept in the page when closed: the answers are what the FAQ markup quotes. */}
      <div className="overflow-hidden transition-[max-height] duration-300 ease-in-out" style={{ maxHeight: open ? "240px" : "0px" }}>
        <p className="pb-4 md:pb-5 text-[14px] md:text-sm text-[var(--foreground-muted)] leading-relaxed max-w-xl">{a}</p>
      </div>
    </div>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="px-1 mb-3 md:px-0 md:mb-10">
      <p className="hidden md:block font-mono text-[10px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-3">{eyebrow}</p>
      <h2 className="text-[20px] font-semibold tracking-[-0.01em] md:text-4xl md:font-bold md:uppercase md:tracking-[-0.015em] text-[var(--foreground)]">{title}</h2>
    </div>
  );
}

function PieceThumb({ piece, sizes }: { piece: ExamplePiece; sizes: string }) {
  return (
    <Link href={`/product/${piece.id}`} className="block relative aspect-[3/4] rounded-xl overflow-hidden bg-white" title={`${piece.brand} — ${piece.name}`}>
      <Image src={piece.imageUrl} alt={`${piece.brand} ${piece.name}`} fill className="object-contain" sizes={sizes} />
    </Link>
  );
}

// ── Live examples ─────────────────────────────────────────────────────────────

function StylistExample({ example, t }: { example: FeatureExample; t: Dict }) {
  const { open } = useStylist();
  const look = example.look;
  const pieces = look?.pieces ?? [];
  const money = useMoneyText();
  const { formatPrice, currency } = useCurrency();
  // The rows' printed prices added up, as the outfit page adds them (OutfitTotal, G2-147).
  const sum = shownTotal(pieces.map((p) => ({ amount: p.price, currency: p.currency })), formatPrice, currency);
  return (
    <div className={`${CARD} overflow-hidden flex flex-col`}>
      <div className="flex items-center gap-2.5 px-[18px] md:px-6 h-14 border-b border-[var(--border)]">
        <span className="w-8 h-8 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center text-[11px] font-bold tracking-[0.06em]" aria-hidden="true">AI</span>
        <span className="text-[15px] md:text-sm font-semibold text-[var(--foreground)]">{t.stylistName}</span>
      </div>
      <div className="p-[18px] md:p-6 flex flex-col gap-3">
        <p className="self-end max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] md:text-sm leading-snug bg-[var(--foreground)] text-[var(--background)]">{look ? <MoneyText text={t.stylistAsk(example.budget)} /> : t.stylistAsk()}</p>
        {look ? (
          <>
            <p className="self-start max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] md:text-sm leading-snug bg-[var(--fg-overlay-08)] text-[var(--foreground)]">
              {t.stylistAnswer(money(look.name), sum)}
            </p>
            <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:gap-3">
              {pieces.map((p) => (
                <li key={p.id} className="min-w-0">
                  <PieceThumb piece={p} sizes="(max-width: 768px) 45vw, 140px" />
                  <p className="mt-1.5 text-[12px] md:text-[11px] text-[var(--foreground-muted)] truncate">{p.brand}</p>
                  <p className="text-[13px] md:text-xs text-[var(--foreground)] leading-snug line-clamp-2">{p.name}</p>
                  {p.price > 0 && <p className="mt-0.5 text-[13px] md:text-xs font-semibold text-[var(--foreground)]"><Price amount={p.price} currency={p.currency} /></p>}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-[14px] md:text-sm text-[var(--foreground-muted)]">{t.noExample}</p>
        )}
      </div>
      <button
        {...stylistIntent}
        onClick={open}
        className="mx-[18px] md:mx-6 mb-[18px] md:mb-6 h-12 rounded-full px-5 flex items-center text-left text-[15px] md:text-sm text-[var(--foreground-muted)] bg-[var(--background)] border border-[var(--border)] hover:border-[var(--foreground-muted)] transition-colors duration-200 cursor-pointer"
      >
        {t.stylistInput}
      </button>
    </div>
  );
}

const BUILDER_SLOTS = ["outerwear", "top", "bottom", "shoes", "accessories", "accessories2"];

function builderHref(pieces: ExamplePiece[]): string {
  const q = new URLSearchParams();
  for (const p of pieces) if (p.slot) q.set(p.slot, p.id);
  const s = q.toString();
  return s ? `/builder?${s}` : "/builder";
}

function BuilderExample({ example, t }: { example: FeatureExample; t: Dict }) {
  const { formatPrice, currency } = useCurrency();
  const look = example.look;
  if (!look) return <div className={`${CARD} p-[18px] md:p-8 text-[14px] md:text-sm text-[var(--foreground-muted)]`}>{t.noExample}</div>;
  const bySlot = new Map(look.pieces.filter((p) => p.slot).map((p) => [p.slot as string, p]));
  const placed = bySlot.size;
  // The placed pieces' printed prices added up, as the outfit page adds its rows (OutfitTotal, G2-147).
  const placedPieces = look.pieces.filter((p) => p.slot);
  const priced = placedPieces.some((p) => p.price > 0);
  const total = shownTotal(placedPieces.map((p) => ({ amount: p.price, currency: p.currency })), formatPrice, currency);
  return (
    <div className={`${CARD} p-[18px] md:p-6`}>
      <ul className="grid grid-cols-3 gap-2 md:gap-3">
        {BUILDER_SLOTS.map((slot) => {
          const p = bySlot.get(slot);
          return (
            <li key={slot} className="min-w-0">
              <p className="mb-1.5 text-[12px] md:text-[11px] text-[var(--foreground-muted)] truncate">{t.slots[slot]}</p>
              {p ? (
                <PieceThumb piece={p} sizes="(max-width: 768px) 30vw, 170px" />
              ) : (
                <div className="aspect-[3/4] rounded-xl border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[12px] text-[var(--foreground-subtle)]">{t.emptySlot}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 md:mt-6 pt-4 md:pt-5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[16px] md:text-base font-semibold text-[var(--foreground)] leading-snug"><MoneyText text={look.name} /></p>
          <p className="text-[13px] md:text-xs text-[var(--foreground-muted)]">
            {t.builderFrom(look.total, placed)}
            {priced && <> · {t.builderTotal} <span className="font-semibold text-[var(--foreground)]">{total}</span></>}
          </p>
        </div>
        <Link href={builderHref(look.pieces)} className={SECONDARY}>{t.open}</Link>
      </div>
    </div>
  );
}

function ImagesExample({ example, t }: { example: FeatureExample; t: Dict }) {
  const look = example.look;
  if (!look) return <div className={`${CARD} p-[18px] md:p-8 text-[14px] md:text-sm text-[var(--foreground-muted)]`}>{t.noExample}</div>;
  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className={`${CARD} overflow-hidden grid grid-cols-[1fr_88px] md:grid-cols-[1fr_120px]`}>
        <Link href={`/outfit/${look.id}`} className="relative block aspect-[4/5] bg-[var(--surface)]">
          <Image src={look.imageUrl} alt={look.name} fill priority className="object-cover" sizes="(max-width: 768px) 75vw, 480px" />
        </Link>
        <div className="p-2 md:p-3 flex flex-col gap-2 md:gap-3 border-l border-[var(--border)]">
          <p className="text-[12px] md:text-[11px] leading-snug text-[var(--foreground-muted)]">{t.imageMadeOf(look.total)}</p>
          {look.pieces.slice(0, 4).map((p) => <PieceThumb key={p.id} piece={p} sizes="120px" />)}
        </div>
      </div>
      {example.more.length > 0 && (
        <div>
          <p className="px-1 md:px-0 mb-2 text-[13px] md:text-xs text-[var(--foreground-muted)]">{t.moreImages}</p>
          <ul className="grid grid-cols-3 gap-2 md:gap-3">
            {example.more.map((o) => (
              <li key={o.id}>
                <Link href={`/outfit/${o.id}`} className="block relative aspect-[4/5] rounded-xl overflow-hidden bg-[var(--surface)]" title={o.name}>
                  <Image src={o.imageUrl} alt={o.name} fill className="object-cover" sizes="(max-width: 768px) 30vw, 200px" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

function PrimaryCta({ feature, label }: { feature: FeatureId; label: string }) {
  const { open } = useStylist();
  if (feature === "ai-stylist") return <button {...stylistIntent} onClick={open} className={PRIMARY}>{label}</button>;
  return <Link href="/builder" className={PRIMARY}>{label}</Link>;
}

export default function FeatureView({ feature, example }: { feature: FeatureId; example: FeatureExample }) {
  const t = useDict(FEATURE_DICT);
  const page = t.pages[feature];
  const others = FEATURE_IDS.filter((id) => id !== feature);

  return (
    <div className="min-h-screen">
      <div className="max-w-[1280px] mx-auto px-3 md:px-12">

        {/* ── Text left, live example right (mockup А) ── */}
        <section className="pt-5 md:pt-24 mb-9 md:mb-28 grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-6 md:gap-16 items-start">
          <div className="px-1 md:px-0 md:pt-4 animate-fade-up">
            <p className="hidden md:block font-mono text-[10px] tracking-[0.22em] uppercase text-[var(--foreground-subtle)] mb-4">{page.kicker}</p>
            <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] md:text-5xl md:leading-[1.05] md:font-black md:uppercase md:tracking-[-0.022em] text-[var(--foreground)] mb-3 md:mb-6">
              {page.title}
            </h1>
            <p className="text-[15px] leading-[1.5] md:text-base md:leading-relaxed text-[var(--foreground-muted)] max-w-xl">{page.lead}</p>
            <ul className="mt-5 md:mt-8 space-y-2.5 md:space-y-3">
              {page.points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 md:gap-3">
                  <span className="mt-[3px] md:mt-1 shrink-0 flex"><Check /></span>
                  <span className="text-[15px] md:text-sm leading-snug text-[var(--foreground)]">{point}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 md:mt-10 flex flex-wrap gap-2.5 md:gap-3">
              <PrimaryCta feature={feature} label={page.cta} />
              <Link href={page.secondary.href} className={SECONDARY}>{page.secondary.label}</Link>
            </div>
          </div>

          <div aria-label={t.example} role="group">
            <p className="hidden md:block font-mono text-[10px] tracking-[0.2em] uppercase text-[var(--foreground-subtle)] mb-3">{t.example}</p>
            {feature === "ai-stylist" && <StylistExample example={example} t={t} />}
            {feature === "look-builder" && <BuilderExample example={example} t={t} />}
            {feature === "look-images" && <ImagesExample example={example} t={t} />}
          </div>
        </section>

        {/* ── How it works ── */}
        <section className="mb-9 md:mb-28">
          <SectionTitle eyebrow={t.howItWorks} title={page.stepsTitle} />
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-5">
            {page.steps.map((step, i) => (
              <li key={step.title} className={`${CARD} p-[18px] md:p-8`}>
                <p className="font-mono text-[12px] md:text-[10px] md:tracking-[0.2em] text-[var(--foreground-subtle)] mb-2 md:mb-6">0{i + 1}</p>
                <h3 className="text-[16px] md:text-lg font-semibold text-[var(--foreground)] mb-1 md:mb-2">{step.title}</h3>
                <p className="text-[14px] md:text-sm leading-relaxed text-[var(--foreground-muted)]">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ── Questions ── */}
        <section className="mb-9 md:mb-28 max-w-3xl">
          <SectionTitle eyebrow={t.questions} title={t.goodToKnow} />
          <div className="rounded-2xl bg-[var(--surface)] md:bg-transparent md:border md:border-[var(--border)] overflow-hidden divide-y divide-[var(--border)]">
            {page.faq.map((item) => (
              <div key={item.q} className="px-4 md:px-6"><FaqItem q={item.q} a={item.a} /></div>
            ))}
          </div>
        </section>

        {/* ── The other features ── */}
        <section className="mb-8 md:mb-20">
          <SectionTitle eyebrow={t.more} title={t.moreTitle} />
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-5">
            {others.map((id) => (
              <li key={id}>
                <Link href={featurePath(id)} className={`${CARD} min-h-14 p-[18px] md:p-8 flex items-center justify-between gap-4 md:hover:border-[var(--foreground-muted)] transition-colors duration-200`}>
                  <span>
                    <span className="block text-[16px] md:text-lg font-semibold text-[var(--foreground)]">{t.names[id]}</span>
                    <span className="block mt-0.5 md:mt-1 text-[14px] md:text-sm text-[var(--foreground-muted)]">{t.blurbs[id]}</span>
                  </span>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 text-[var(--foreground-muted)]">
                    <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
