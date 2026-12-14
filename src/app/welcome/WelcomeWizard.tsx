"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/components/auth/clerk-client";
import type { Gender, Product, StyleKeyword } from "@/lib/types";
import { STYLE_KEYWORD_LIST, styleLabel } from "@/lib/style-keywords";
import { sanitizeStylePreferences } from "@/lib/style-profile";
import { queryParams, type CataloguePage } from "@/lib/catalogue/query";
import { useCurrency } from "@/lib/context/currency-context";
import { photoBackdrop } from "@/lib/image";
import { compressPhoto } from "@/components/look/StylePicker";
import { LookDrawing } from "@/components/look/LookDrawing";
import { generationStyleLabel, type GenerationStyle } from "@/lib/look-generation";
import { loadLocalLooks, newLookId, pushLook, saveLocalLooks, type SavedLook } from "@/lib/looks-storage";
import { UpgradeModal, parseUpgradePrompt, type UpgradePrompt } from "@/components/upgrade/UpgradeModal";
import { rememberOnboardingLocally, safeNext, stylistQuestion, type OnboardingStatus } from "@/lib/onboarding";
import { track } from "@/lib/analytics/track";
import ProductImage from "@/components/product/ProductImage";
import { defineDict } from "@/lib/i18n/locale";
import { useDict } from "@/lib/context/locale-context";
import { LOOK } from "@/lib/i18n/look";
import { ukStyle } from "@/lib/i18n/catalog-uk";

/**
 * The newcomer's onboarding (G2-24, variant A of the mockup: a wizard of five
 * steps, two columns on a laptop).
 *
 *   1. Style — who the look is for and the styles they like. Written to the
 *      profile's `stylePreferences` (lib/style-profile), which the stylist reads.
 *   2. A top.   3. A bottom and shoes — cards from the catalogue, filtered by
 *      step 1.   4. How to show it — mannequin, flat lay or on the shopper.
 *   5. The look — drawn (the first image is free, David 2026-12-07), saved to
 *      My looks, with a ready question for the stylist.
 *
 * "Skip" on every step leaves the wizard for good: the choice is kept in
 * `unsafeMetadata.onboarding` (lib/onboarding) and the gate stops sending the
 * account here. On a laptop the right column shows the look as it grows; on a
 * phone a strip of three thumbnails under the progress bar does.
 */

type PieceSlot = "top" | "bottom" | "shoes";

const SLOT_CATEGORIES: Record<PieceSlot, string[]> = {
  top: ["tops", "shirts", "knitwear"],
  bottom: ["bottoms", "jeans", "shorts", "skirts", "dresses", "jumpsuits"],
  shoes: ["footwear"],
};
const STEP_COUNT = 5;
const PAGE_SIZE = 9;
const SHOW_IDS: GenerationStyle[] = ["mannequin", "flatlay", "tryon"];

/**
 * The wizard's words (G2-115). The pieces' brands and names are the store's
 * and stay as they are (`translate="no"`). The question for the stylist goes
 * to the AI in the reader's language, as the stylist's quick replies do.
 */
const WELCOME = defineDict({
  en: {
    slot: { top: "Top", bottom: "Bottom", shoes: "Shoes" } as Record<PieceSlot, string>,
    steps: ["Style", "Top", "Bottom & shoes", "How to show", "Your look"],
    show: {
      mannequin: { label: "On a mannequin", hint: "The pieces on a neutral mannequin, studio light." },
      flatlay: { label: "Flat lay", hint: "The pieces laid out from above." },
      tryon: { label: "On me", hint: "Upload a full-length photo — we dress you in the look." },
    } as Record<GenerationStyle, { label: string; hint: string }>,
    styleHint: {
      casual: "Easy, everyday",
      minimal: "Clean lines, few colours",
      classic: "Timeless, tailored",
      streetwear: "Bold, oversized",
      sporty: "Active, comfortable",
    } as Record<string, string>,
    styleName: (s: string) => styleLabel(s),
    loadFailed: "Could not load the pieces. Check your connection and try again.",
    widened: (slot: PieceSlot) => `No ${({ top: "top", bottom: "bottom", shoes: "shoes" } as Record<PieceSlot, string>)[slot]} in your styles yet — here are all of them.`,
    showMore: "Show more",
    firstLookName: "My first look",
    drawFailed: (serverText: unknown) => (typeof serverText === "string" && serverText ? serverText : "The picture could not be drawn. Try again."),
    networkError: "Network error. Check your connection and try again.",
    heading: [
      { title: "What's your style?", lead: "Pick who the look is for and the styles you like. The stylist will remember them." },
      { title: "Pick a top", lead: "Start your first look with one piece." },
      { title: "Now a bottom and shoes", lead: "Two more pieces and the look is ready to show." },
      { title: "How should we show it?", lead: "Choose how the picture of your look is made." },
      { title: "Your first look", lead: "It's saved in My looks. Ask the stylist what to change, or keep building." },
    ],
    freeLead: "Your first picture is on us.",
    drawingTitle: "Drawing your look…",
    lookFor: "The look is for",
    gender: [["women", "Women"], ["men", "Men"], ["unisex", "Anyone"]] as [Gender, string][],
    stylesYouLike: "Styles you like · any number",
    pieceTabs: "Piece",
    freeUsedBefore: "Your free picture is used. The look will be saved as a collage — pictures come with",
    freeUsedAfter: ".",
    changePhoto: "Change photo",
    choosePhoto: "Choose a photo",
    yourPhoto: "Your photo",
    photoOnlyHere: "Used only to draw this picture.",
    firstLookAlt: "Your first look",
    tryAgain: "Try again",
    saveFailed: "The look is on this device but did not reach your account yet. It will sync next time you open the builder.",
    readyForStylist: "Ready for the stylist",
    askStylist: "Ask the stylist",
    keepBuilding: "Keep building",
    goToMyLooks: "Go to My looks",
    home: "GOO home",
    stepOf: (n: number, of: number) => `Step ${n} of ${of}`,
    skip: "Skip",
    done: "Done",
    skipFailed: "Couldn't save this to your account. We won't show these steps again on this device.",
    continue: "Continue",
    back: "Back",
    next: "Next",
    saveMyLook: "Save my look",
    drawFree: "Draw it free",
    drawMyLook: "Draw my look",
    yourLook: "Your look",
    piecesOf: (n: number) => `${n} of 3 pieces`,
    question: (pieces: { brand: string; name: string }[], styles: StyleKeyword[], gender: Gender | null) =>
      stylistQuestion(pieces, styles, gender),
  },
  uk: {
    slot: { top: "Верх", bottom: "Низ", shoes: "Взуття" },
    steps: ["Стиль", "Верх", "Низ і взуття", "Як показати", "Ваш образ"],
    show: {
      mannequin: { label: "На манекені", hint: "Речі на нейтральному манекені, студійне світло." },
      flatlay: { label: "Розкладка", hint: "Речі, розкладені й зняті згори." },
      tryon: { label: "На мені", hint: "Завантажте фото на весь зріст — ми вдягнемо вас в образ." },
    },
    styleHint: {
      casual: "Просто, на щодень",
      minimal: "Чисті лінії, мало кольорів",
      classic: "Позачасово, по фігурі",
      streetwear: "Сміливо, оверсайз",
      sporty: "Активно, зручно",
    },
    styleName: (s: string) => ukStyle(s),
    loadFailed: "Не вдалося завантажити речі. Перевірте інтернет і спробуйте ще раз.",
    widened: (slot: PieceSlot) =>
      `${({ top: "Верху", bottom: "Низу", shoes: "Взуття" } as Record<PieceSlot, string>)[slot]} у ваших стилях поки немає — ось усі варіанти.`,
    showMore: "Показати ще",
    firstLookName: "Мій перший образ",
    drawFailed: () => "Не вдалося намалювати фото. Спробуйте ще раз.",
    networkError: "Немає з’єднання. Перевірте інтернет і спробуйте ще раз.",
    heading: [
      { title: "Який ваш стиль?", lead: "Оберіть, для кого образ і які стилі вам до вподоби. Стиліст їх запам’ятає." },
      { title: "Оберіть верх", lead: "Почніть перший образ з однієї речі." },
      { title: "Тепер низ і взуття", lead: "Ще дві речі — і образ можна показати." },
      { title: "Як його показати?", lead: "Оберіть, як буде зроблено фото вашого образу." },
      { title: "Ваш перший образ", lead: "Він уже в «Моїх образах». Запитайте стиліста, що змінити, або збирайте далі." },
    ],
    freeLead: "Перше фото — за наш рахунок.",
    drawingTitle: "Малюємо ваш образ…",
    lookFor: "Для кого образ",
    gender: [["women", "Для жінок"], ["men", "Для чоловіків"], ["unisex", "Для всіх"]],
    stylesYouLike: "Стилі до вподоби · скільки завгодно",
    pieceTabs: "Річ",
    freeUsedBefore: "Безкоштовне фото вже використано. Образ збережеться колажем — фото є в тарифі",
    freeUsedAfter: ".",
    changePhoto: "Змінити фото",
    choosePhoto: "Обрати фото",
    yourPhoto: "Ваше фото",
    photoOnlyHere: "Потрібне лише для цього фото.",
    firstLookAlt: "Ваш перший образ",
    tryAgain: "Спробувати ще раз",
    saveFailed: "Образ є на цьому пристрої, але ще не дійшов до акаунта. Він синхронізується, коли ви наступного разу відкриєте конструктор.",
    readyForStylist: "Питання для стиліста",
    askStylist: "Запитати стиліста",
    keepBuilding: "Збирати далі",
    goToMyLooks: "До «Моїх образів»",
    home: "GOO — на головну",
    stepOf: (n: number, of: number) => `Крок ${n} з ${of}`,
    skip: "Пропустити",
    done: "Готово",
    skipFailed: "Не вдалося зберегти це в акаунті. На цьому пристрої ці кроки більше не з’являться.",
    continue: "Далі",
    back: "Назад",
    next: "Далі",
    saveMyLook: "Зберегти образ",
    drawFree: "Намалювати безкоштовно",
    drawMyLook: "Намалювати образ",
    yourLook: "Ваш образ",
    piecesOf: (n: number) => `${n} з 3 речей`,
    question: (pieces: { brand: string; name: string }[], styles: StyleKeyword[], gender: Gender | null) => {
      const items = pieces.map((p) => `${p.brand} ${p.name}`.trim()).join(", ");
      const style = styles.length ? ` Мені подобається стиль: ${styles.map((s) => ukStyle(s).toLowerCase()).join(" і ")}.` : "";
      const who = gender === "men" ? " для чоловіків" : gender === "women" ? " для жінок" : "";
      return `Це мій перший образ${who}: ${items}.${style} Що б ви додали чи змінили, щоб він працював краще?`;
    },
  },
});

interface FreeState {
  /** Can this account draw an image now: a paid plan, or the free one left. */
  canDraw: boolean | null;
  /** The free first image is what will be used. */
  free: boolean;
}

// ── Small pieces ─────────────────────────────────────────────────────────────

function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d={back ? "M7.5 2.5L4 6l3.5 3.5" : "M4.5 2.5L8 6l-3.5 3.5"}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function chip(active: boolean) {
  return `h-10 px-4 rounded-full border text-[13px] font-medium transition-colors duration-200 ${
    active
      ? "bg-[var(--foreground)] text-[var(--background)] border-[var(--foreground)]"
      : "bg-[var(--surface)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--foreground)]"
  }`;
}

/** One piece of the look in the preview: its photo, or an empty frame. */
function PreviewTile({ slot, product, compact }: { slot: PieceSlot; product?: Product; compact?: boolean }) {
  const t = useDict(WELCOME);
  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <div
        className={`relative aspect-[3/4] overflow-hidden rounded-xl border ${
          product ? "border-[var(--border)] bg-white" : "border-dashed border-[var(--border-strong)] bg-[var(--surface)]"
        }`}
        style={product ? photoBackdrop(product.bgColor) : undefined}
      >
        {product ? (
          <ProductImage src={product.imageUrl} alt={product.name} fill className="object-contain" sizes={compact ? "80px" : "160px"} />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)]">
            {t.slot[slot]}
          </span>
        )}
      </div>
      {!compact && (
        <p translate={product ? "no" : undefined} className="text-[12px] text-[var(--foreground-muted)] truncate">{product ? product.brand : t.slot[slot]}</p>
      )}
    </div>
  );
}

// ── The catalogue cards of one slot ──────────────────────────────────────────

function PiecePicker({
  slot,
  gender,
  styles,
  selectedId,
  onSelect,
}: {
  slot: PieceSlot;
  gender: Gender | null;
  styles: StyleKeyword[];
  selectedId: string | null;
  onSelect: (p: Product) => void;
}) {
  const { formatPrice } = useCurrency();
  const t = useDict(WELCOME);
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // No piece matches the styles picked: the slot shows every style instead,
  // and says so.
  const [widened, setWidened] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000));

  const load = useCallback(
    async (offset: number, useStyles: boolean): Promise<CataloguePage | null> => {
      const params = queryParams({
        surface: "builder",
        categories: SLOT_CATEGORIES[slot],
        gender,
        styles: useStyles ? styles : [],
        sort: "featured",
        seed,
      });
      params.set("offset", String(offset));
      params.set("limit", String(PAGE_SIZE));
      const res = await fetch(`/api/products/list?${params}`);
      if (!res.ok) return null;
      return (await res.json()) as CataloguePage;
    },
    [slot, gender, styles, seed],
  );

  useEffect(() => {
    // Mounted once per slot and step: the first load starts from the initial
    // "loading" state, so nothing is reset here.
    let live = true;
    (async () => {
      let page = await load(0, styles.length > 0);
      let wide = false;
      if (page && page.total === 0 && styles.length > 0) {
        page = await load(0, false);
        wide = true;
      }
      if (!live) return;
      if (!page) setFailed(true);
      else {
        setItems(page.items.map((i) => i.product));
        setTotal(page.total);
        setWidened(wide);
      }
      setLoading(false);
    })().catch(() => {
      if (live) {
        setFailed(true);
        setLoading(false);
      }
    });
    return () => {
      live = false;
    };
  }, [load, styles.length]);

  const more = async () => {
    setLoading(true);
    const page = await load(items.length, !widened && styles.length > 0).catch(() => null);
    if (page) {
      const seen = new Set(items.map((p) => p.id));
      setItems([...items, ...page.items.map((i) => i.product).filter((p) => !seen.has(p.id))]);
      setTotal(page.total);
    }
    setLoading(false);
  };

  if (failed) {
    return <p className="text-[14px] text-[var(--foreground-muted)]">{t.loadFailed}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {widened && (
        <p className="text-[13px] text-[var(--foreground-muted)]">
          {t.widened(slot)}
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {items.map((p) => {
          const active = p.id === selectedId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p)}
              aria-pressed={active}
              className={`group relative flex flex-col overflow-hidden rounded-xl border bg-[var(--surface)] text-left transition-colors duration-200 ${
                active ? "border-[var(--foreground)]" : "border-[var(--border)] hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-white" style={photoBackdrop(p.bgColor)}>
                <ProductImage src={p.imageUrl} alt={p.name} fill className="object-contain" sizes="(max-width: 640px) 45vw, 200px" />
                {active && (
                  <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center bg-[var(--foreground)] text-[var(--background)]">
                    <Check />
                  </span>
                )}
              </div>
              <div className="px-3.5 pt-3 pb-3.5">
                <p translate="no" className="text-[14px] font-semibold text-[var(--foreground)] truncate leading-snug">{p.brand}</p>
                <p translate="no" className="text-[12px] text-[var(--foreground-muted)] truncate mt-0.5 leading-snug">{p.name}</p>
                <p className="text-[13px] font-medium text-[var(--foreground)] mt-1.5">{formatPrice(p.priceMin, p.currency)}</p>
              </div>
            </button>
          );
        })}
        {loading &&
          Array.from({ length: items.length ? 3 : PAGE_SIZE }).map((_, i) => (
            <div key={`s${i}`} className="aspect-[3/4] rounded-xl bg-[var(--surface)] animate-pulse" aria-hidden="true" />
          ))}
      </div>
      {!loading && items.length < total && (
        <button
          type="button"
          onClick={more}
          className="self-center h-10 px-5 rounded-xl border border-[var(--border)] text-[12px] font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors"
        >
          {t.showMore}
        </button>
      )}
    </div>
  );
}

// ── The wizard ───────────────────────────────────────────────────────────────

export function WelcomeWizard() {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { formatPrice, convertToUsd } = useCurrency();
  const t = useDict(WELCOME);
  const lk = useDict(LOOK);

  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<Gender | null>(null);
  const [styles, setStyles] = useState<StyleKeyword[]>([]);
  const [pieces, setPieces] = useState<Partial<Record<PieceSlot, Product>>>({});
  const [lowerSlot, setLowerSlot] = useState<"bottom" | "shoes">("bottom");
  const [show, setShow] = useState<GenerationStyle>("mannequin");
  const [photo, setPhoto] = useState<string | null>(null);
  const [freeState, setFreeState] = useState<FreeState>({ canDraw: null, free: false });

  const [drawing, setDrawing] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<UpgradePrompt | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const seeded = useRef(false);
  const finishing = useRef(false);

  // Signed out: the wizard is for an account. Sign-up first, then back here.
  useEffect(() => {
    if (isLoaded && !user) router.replace(`/register?redirect_url=${encodeURIComponent("/welcome")}`);
  }, [isLoaded, user, router]);

  // Styles already in the profile are picked from the start.
  useEffect(() => {
    if (!user || seeded.current) return;
    seeded.current = true;
    const prefs = sanitizeStylePreferences((user.unsafeMetadata as { stylePreferences?: unknown }).stylePreferences);
    if (prefs.selectedStyles.length) setStyles(prefs.selectedStyles);
  }, [user]);

  // Can this account draw the picture, and is it the free one?
  useEffect(() => {
    if (!user) return;
    let live = true;
    fetch("/api/user/usage")
      .then((r) => (r.ok ? r.json() : null))
      .then((u: { images?: { limit: number; used: number | null }; freeImage?: { available: boolean | null } } | null) => {
        if (!live || !u) return;
        if (u.freeImage) setFreeState({ canDraw: u.freeImage.available !== false, free: u.freeImage.available !== false });
        else {
          const left = u.images && u.images.used !== null ? u.images.limit - u.images.used : null;
          setFreeState({ canDraw: left === null ? true : left > 0, free: false });
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [user]);

  const leaveTo = () => safeNext(new URLSearchParams(window.location.search).get("next"));

  /** Keep the wizard's answer on the account: it is not shown again. */
  /**
   * Keep the wizard's answer on the account, and in this browser first: if
   * Clerk cannot save it, the gate still does not bring the shopper back here.
   * False when the account did not take it.
   */
  const markOnboarding = useCallback(
    async (status: OnboardingStatus): Promise<boolean> => {
      if (!user) return false;
      rememberOnboardingLocally(user.id, status);
      try {
        await user.update({
          unsafeMetadata: { ...user.unsafeMetadata, onboarding: { status, at: new Date().toISOString() } },
        });
        return true;
      } catch {
        return false;
      }
    },
    [user],
  );

  // "Skip" whose answer did not reach the account: said, not hidden, and the
  // shopper goes on with "Continue".
  const [skipFailed, setSkipFailed] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const skip = async () => {
    if (skipping) return;
    setSkipping(true);
    const ok = await markOnboarding("skipped");
    setSkipping(false);
    if (ok) router.push(leaveTo());
    else setSkipFailed(true);
  };

  /** Step 1's choice into the profile, where the stylist reads it (G2-23). */
  const saveStyles = async () => {
    if (!user) return;
    const meta = user.unsafeMetadata as { stylePreferences?: unknown };
    const prefs = sanitizeStylePreferences(meta.stylePreferences);
    try {
      await user.update({ unsafeMetadata: { ...user.unsafeMetadata, stylePreferences: { ...prefs, selectedStyles: styles } } });
    } catch {
      /* the look still gets made; the profile can be filled in later */
    }
  };

  const pick = (slot: PieceSlot, p: Product) => {
    setPieces((prev) => ({ ...prev, [slot]: prev[slot]?.id === p.id ? undefined : p }));
    if (slot === "bottom" && pieces.bottom?.id !== p.id && !pieces.shoes) setLowerSlot("shoes");
  };

  const chosen = (["top", "bottom", "shoes"] as PieceSlot[]).filter((s) => pieces[s]);
  const totalUsd = chosen.reduce((sum, s) => sum + convertToUsd(pieces[s]!.priceMin, pieces[s]!.currency || "USD"), 0);

  /** The look in My looks, with the picture when there is one. */
  const saveLook = async (generatedImage: string | null, style: GenerationStyle | null) => {
    const id = savedId ?? newLookId();
    const look: SavedLook = {
      id,
      savedAt: new Date().toISOString(),
      name: t.firstLookName,
      pieces: chosen.map((slot) => ({
        slot,
        productId: pieces[slot]!.id,
        variantId: null,
        imageUrl: pieces[slot]!.imageUrl,
        name: pieces[slot]!.name,
      })),
      totalPrice: totalUsd,
      styleKeywords: styles,
      ...(gender && gender !== "unisex" && { gender }),
      ...(generatedImage && { generatedImage }),
      ...(generatedImage && style && { generatedStyle: style }),
    };
    saveLocalLooks([look, ...loadLocalLooks().filter((l) => l.id !== id)].slice(0, 50));
    setSavedId(id);
    const { ok } = await pushLook(look);
    setSaveFailed(!ok);
    if (ok) track("save_outfit", { targetId: id, source: "welcome", withImage: Boolean(generatedImage) });
  };

  const draw = async () => {
    if (drawing) return;
    setDrawing(true);
    setDrawError(null);
    track("generate_start", { source: "welcome", style: show });
    try {
      const res = await fetch("/api/generate-outfit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          style: show,
          ...(show === "tryon" && photo ? { userPhotoDataUri: photo } : {}),
          pieces: chosen.map((slot) => {
            const p = pieces[slot]!;
            return {
              slot,
              name: p.name,
              brand: p.brand,
              category: p.category,
              material: p.material,
              colors: p.colors,
              styleKeywords: p.styleKeywords,
              imageUrl: p.imageUrl,
            };
          }),
        }),
      });
      const up = await parseUpgradePrompt(res);
      if (up) {
        setUpgrade(up);
        setFreeState({ canDraw: false, free: false });
        track("generate_error", { source: "welcome", reason: "plan" });
        await saveLook(null, null);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.imageUrl) {
        // English keeps the server's sentence; Ukrainian says it by the reply's code (G2-114).
        setDrawError(lk.photoError(json.code, json.error) ?? t.drawFailed(json.error));
        track("generate_error", { source: "welcome", reason: "failed" });
        return;
      }
      setImage(json.imageUrl);
      if (json.freeImage) setFreeState({ canDraw: false, free: false });
      track("generate_success", { source: "welcome", style: show, free: Boolean(json.freeImage) });
      await saveLook(json.imageUrl, show);
    } catch {
      setDrawError(t.networkError);
      track("generate_error", { source: "welcome", reason: "network" });
    } finally {
      setDrawing(false);
    }
  };

  // Reaching the last step: the wizard is done, the picture is drawn (or, with
  // no image left, the look is saved as a collage).
  useEffect(() => {
    if (step !== 4 || finishing.current) return;
    finishing.current = true;
    void markOnboarding("done");
    if (freeState.canDraw === false) void saveLook(null, null);
    else void draw();
    // Runs once on entering the step; draw/saveLook read the state of that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const next = async () => {
    if (step === 0) void saveStyles();
    setStep((s) => Math.min(s + 1, STEP_COUNT - 1));
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0 });
  };

  const canNext =
    step === 0 ? gender !== null : step === 1 ? Boolean(pieces.top) : step === 2 ? Boolean(pieces.bottom && pieces.shoes) : step === 3 ? show !== "tryon" || Boolean(photo) : false;

  const builderHref = (ask?: string) => {
    const params = new URLSearchParams();
    for (const slot of chosen) params.set(slot, pieces[slot]!.id);
    if (savedId) params.set("editId", savedId);
    if (ask) params.set("ask", ask);
    return `/builder?${params}`;
  };
  const question = t.question(chosen.map((s) => pieces[s]!), styles, gender);

  if (!isLoaded || !user) {
    return <div className="min-h-screen bg-[var(--background)]" aria-busy="true" />;
  }

  // ── Steps ──────────────────────────────────────────────────────────────────

  const heading = {
    title: step === 4 && !image && drawing ? t.drawingTitle : t.heading[step].title,
    lead: step === 3 && freeState.free ? t.freeLead : t.heading[step].lead,
  };

  const body = (() => {
    if (step === 0) {
      return (
        <div className="flex flex-col gap-8">
          <div>
            <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-muted)] mb-3">{t.lookFor}</p>
            <div className="flex flex-wrap gap-2">
              {t.gender.map(([g, label]) => (
                <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)} className={chip(gender === g)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-muted)] mb-3">{t.stylesYouLike}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {STYLE_KEYWORD_LIST.map((s) => {
                const active = styles.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStyles(active ? styles.filter((x) => x !== s) : [...styles, s])}
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left transition-colors duration-200 ${
                      active ? "border-[var(--foreground)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span>
                      <span className="block text-[15px] font-semibold text-[var(--foreground)]">{t.styleName(s)}</span>
                      <span className="block text-[13px] text-[var(--foreground-muted)] mt-0.5">{t.styleHint[s]}</span>
                    </span>
                    <span
                      className={`w-6 h-6 shrink-0 rounded-full border flex items-center justify-center ${
                        active ? "bg-[var(--foreground)] border-[var(--foreground)] text-[var(--background)]" : "border-[var(--border-strong)]"
                      }`}
                    >
                      {active && <Check />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }
    if (step === 1) {
      return <PiecePicker slot="top" gender={gender} styles={styles} selectedId={pieces.top?.id ?? null} onSelect={(p) => pick("top", p)} />;
    }
    if (step === 2) {
      return (
        <div className="flex flex-col gap-5">
          <div className="flex gap-2" role="tablist" aria-label={t.pieceTabs}>
            {(["bottom", "shoes"] as const).map((s) => (
              <button key={s} type="button" role="tab" aria-selected={lowerSlot === s} onClick={() => setLowerSlot(s)} className={chip(lowerSlot === s)}>
                <span className="inline-flex items-center gap-2">
                  {t.slot[s]}
                  {pieces[s] && <Check />}
                </span>
              </button>
            ))}
          </div>
          {/* Both stay mounted so switching keeps each list where it was. */}
          <div className={lowerSlot === "bottom" ? "" : "hidden"}>
            <PiecePicker slot="bottom" gender={gender} styles={styles} selectedId={pieces.bottom?.id ?? null} onSelect={(p) => pick("bottom", p)} />
          </div>
          <div className={lowerSlot === "shoes" ? "" : "hidden"}>
            <PiecePicker slot="shoes" gender={gender} styles={styles} selectedId={pieces.shoes?.id ?? null} onSelect={(p) => pick("shoes", p)} />
          </div>
        </div>
      );
    }
    if (step === 3) {
      return (
        <div className="flex flex-col gap-3">
          {freeState.canDraw === false && (
            <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[13px] text-[var(--foreground-muted)]">
              {t.freeUsedBefore}{" "}
              <Link href="/plans" translate="no" className="text-[var(--foreground)] underline underline-offset-4">Basic</Link>{t.freeUsedAfter}
            </p>
          )}
          {SHOW_IDS.map((id) => {
            const o = { id, ...t.show[id] };
            const active = show === o.id;
            return (
              <div key={o.id} className={`rounded-xl border bg-[var(--surface)] transition-colors duration-200 ${active ? "border-[var(--foreground)]" : "border-[var(--border)]"}`}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setShow(o.id)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-4 text-left"
                >
                  <span>
                    <span className="block text-[15px] font-semibold text-[var(--foreground)]">{o.label}</span>
                    <span className="block text-[13px] text-[var(--foreground-muted)] mt-0.5">{o.hint}</span>
                  </span>
                  <span
                    className={`w-6 h-6 shrink-0 rounded-full border flex items-center justify-center ${
                      active ? "bg-[var(--foreground)] border-[var(--foreground)] text-[var(--background)]" : "border-[var(--border-strong)]"
                    }`}
                  >
                    {active && <Check />}
                  </span>
                </button>
                {o.id === "tryon" && active && (
                  <div className="px-4 pb-4">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <span className="h-10 px-4 rounded-xl border border-[var(--border)] flex items-center text-[12px] font-medium text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors">
                        {photo ? t.changePhoto : t.choosePhoto}
                      </span>
                      {photo && (
                        // eslint-disable-next-line @next/next/no-img-element -- a local data URI, nothing to optimise
                        <img src={photo} alt={t.yourPhoto} className="h-14 w-11 rounded-lg object-cover border border-[var(--border)]" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) setPhoto(await compressPhoto(file));
                        }}
                      />
                    </label>
                    <p className="mt-2 text-[12px] text-[var(--foreground-subtle)]">{t.photoOnlyHere}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }
    // Step 5 — the look.
    return (
      <div className="flex flex-col gap-6">
        <div className="relative mx-auto w-full max-w-[420px] aspect-[3/4] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:hidden">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- the generated picture, already sized
            <img src={image} alt={t.firstLookAlt} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 grid grid-cols-3 gap-2 p-3 content-center">
              {(["top", "bottom", "shoes"] as PieceSlot[]).map((s) => (
                <PreviewTile key={s} slot={s} product={pieces[s]} compact />
              ))}
            </div>
          )}
          {drawing && <LookDrawing style={show} />}
        </div>
        {drawError && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[13px] text-[var(--foreground-muted)]">{drawError}</p>
            <button type="button" onClick={draw} className="text-[13px] text-[var(--foreground)] underline underline-offset-4">
              {t.tryAgain}
            </button>
          </div>
        )}
        {saveFailed && (
          <p className="text-[13px] text-[var(--foreground-muted)]">
            {t.saveFailed}
          </p>
        )}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-muted)] mb-2">{t.readyForStylist}</p>
          {/* The question carries the pieces' names as the store writes them. */}
          <p translate="no" className="text-[14px] leading-relaxed text-[var(--foreground)]">{question}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={builderHref(question)}
            className="flex-1 h-12 rounded-xl flex items-center justify-center text-xs tracking-[0.14em] uppercase font-medium bg-[var(--foreground)] text-[var(--background)] hover:opacity-80 transition-opacity duration-200"
          >
            {t.askStylist}
          </Link>
          <Link
            href={builderHref()}
            className="flex-1 h-12 rounded-xl flex items-center justify-center text-xs tracking-[0.14em] uppercase font-medium text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--foreground)] transition-colors duration-200"
          >
            {t.keepBuilding}
          </Link>
        </div>
        <Link href="/saved?tab=looks" className="self-center text-sm text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors underline underline-offset-4">
          {t.goToMyLooks}
        </Link>
      </div>
    );
  })();

  // ── Layout ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Top bar: wordmark, step count, Skip. */}
      <header className="sticky top-0 z-30 bg-[var(--background)] border-b border-[var(--border)]">
        <div className="mx-auto max-w-[1200px] px-4 md:px-8 h-14 md:h-16 flex items-center justify-between gap-4">
          <Link href="/" className="font-black text-[22px] md:text-[24px] tracking-[-0.04em] text-[var(--foreground)]" aria-label={t.home}>
            GOO
          </Link>
          <p className="text-[11px] tracking-[0.14em] uppercase text-[var(--foreground-muted)]" aria-live="polite">
            {t.stepOf(step + 1, STEP_COUNT)}
          </p>
          {step < 4 ? (
            <button type="button" onClick={skip} className="text-sm text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors">
              {t.skip}
            </button>
          ) : (
            <Link href={leaveTo()} className="text-sm text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors">
              {t.done}
            </Link>
          )}
        </div>
        {/* Progress: one segment per step. */}
        <div className="mx-auto max-w-[1200px] px-4 md:px-8 pb-3 flex gap-1.5" aria-hidden="true">
          {t.steps.map((label, i) => (
            <div key={i} className={`h-[3px] flex-1 rounded-full ${i <= step ? "bg-[var(--foreground)]" : "bg-[var(--border)]"}`} />
          ))}
        </div>
      </header>

      {skipFailed && (
        <div role="alert" className="mx-auto max-w-[1200px] px-4 md:px-8 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <p className="text-[13px] text-[var(--foreground-muted)]">
              {t.skipFailed}
            </p>
            <Link href={leaveTo()} className="text-[13px] font-medium text-[var(--foreground)] underline underline-offset-4">
              {t.continue}
            </Link>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1200px] px-4 md:px-8 pt-6 md:pt-10 pb-32 lg:pb-16 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <main className="min-w-0">
          <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">{t.steps[step]}</p>
          <h1 className="mt-2 text-[28px] md:text-4xl font-bold leading-tight tracking-[-0.015em]">{heading.title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--foreground-muted)] max-w-[560px]">{heading.lead}</p>

          {/* Phones: the look so far, as three thumbnails. */}
          {step > 0 && step < 4 && (
            <div className="lg:hidden mt-5 grid grid-cols-3 gap-2 max-w-[240px]">
              {(["top", "bottom", "shoes"] as PieceSlot[]).map((s) => (
                <PreviewTile key={s} slot={s} product={pieces[s]} compact />
              ))}
            </div>
          )}

          <div className="mt-6 md:mt-8">{body}</div>

          {/* Back / Next. A bar pinned to the bottom on phones. */}
          {step < 4 && (
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--background)] px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] lg:static lg:mt-10 lg:border-0 lg:p-0 lg:bg-transparent">
              <div className="mx-auto max-w-[1200px] flex gap-3 lg:max-w-none">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={back}
                    className="h-12 px-5 rounded-xl border border-[var(--border)] flex items-center gap-2 text-xs tracking-[0.14em] uppercase font-medium text-[var(--foreground)] hover:border-[var(--foreground)] transition-colors duration-200"
                  >
                    <Chevron back /> {t.back}
                  </button>
                )}
                <button
                  type="button"
                  data-welcome-next
                  onClick={next}
                  disabled={!canNext}
                  className="flex-1 lg:flex-none lg:px-10 h-12 rounded-xl flex items-center justify-center gap-2 text-xs tracking-[0.14em] uppercase font-medium bg-[var(--foreground)] text-[var(--background)] hover:opacity-80 transition-opacity duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {step === 3 ? (freeState.canDraw === false ? t.saveMyLook : freeState.free ? t.drawFree : t.drawMyLook) : t.next}
                  <Chevron />
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Laptops: the look as it grows, then its picture. */}
        <aside className="hidden lg:block">
          <div className="sticky top-28 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)]">{t.yourLook}</p>
            {step === 4 ? (
              <div className="relative mt-4 aspect-[3/4] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--background)]">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- the generated picture, already sized
                  <img src={image} alt={t.firstLookAlt} className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <div className="absolute inset-0 grid grid-cols-3 gap-2 p-3 content-center">
                    {(["top", "bottom", "shoes"] as PieceSlot[]).map((s) => (
                      <PreviewTile key={s} slot={s} product={pieces[s]} compact />
                    ))}
                  </div>
                )}
                {drawing && <LookDrawing style={show} />}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {(["top", "bottom", "shoes"] as PieceSlot[]).map((s) => (
                  <PreviewTile key={s} slot={s} product={pieces[s]} />
                ))}
              </div>
            )}
            <div className="mt-5 pt-4 border-t border-[var(--border)] flex items-baseline justify-between">
              <span className="text-[13px] text-[var(--foreground-muted)]">
                {t.piecesOf(chosen.length)}{image ? ` · ${lk.style[show] ?? generationStyleLabel(show)}` : ""}
              </span>
              <span className="text-[15px] font-semibold">{chosen.length ? formatPrice(totalUsd, "USD") : "—"}</span>
            </div>
            {styles.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {styles.map((s) => (
                  <span key={s} className="h-7 px-3 rounded-full border border-[var(--border)] text-[11px] flex items-center text-[var(--foreground-muted)]">
                    {t.styleName(s)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      <UpgradeModal prompt={upgrade} onClose={() => setUpgrade(null)} />
    </div>
  );
}
