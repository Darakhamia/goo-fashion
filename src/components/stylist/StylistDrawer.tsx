"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { cardsByIds, firstCards } from "@/lib/catalogue/fetch-pieces";
import { useCurrency, useToUsd } from "@/lib/context/currency-context";
import { hasPrice, itemPrice } from "@/lib/price";
import { SHOP } from "@/lib/i18n/shop";
import { builderSlots } from "@/lib/builder-slots";
import { useAuth } from "@/lib/context/auth-context";
import type { ChatSession } from "@/app/api/stylist/chat/sessions/route";
import { MAX_SAVED_MESSAGES } from "@/lib/stylist-history";
import { track } from "@/lib/analytics/track";
import { defineDict, pluralUk } from "@/lib/i18n/locale";
import { useDict, useLocale } from "@/lib/context/locale-context";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";

// ── Internal types ────────────────────────────────────────────────────────────

interface OutfitPiece {
  slot: string;
  productId: string;
  name: string;
  brand: string;
  priceMin: number;
  styleKeywords: string[];
  category: string;
}

export interface BrowseContext {
  view: "outfits" | "pieces";
  searchQuery?: string;
  categories?: string[];
  brands?: string[];
  /** Outfits view: the seasons the shopper filtered by. */
  seasons?: string[];
  gender?: string;
  styles?: string[];
  priceLabel?: string;
  visibleCount?: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestions?: Product[];
  isError?: true;
  /** A guest's daily limit: the bubble carries a sign-up button (G2-90). */
  askSignUp?: true;
}

// ── Text helpers ──────────────────────────────────────────────────────────────

function cleanReplyText(text: string): string {
  return text
    // Strip leftover JSON blocks (fenced or bare) first
    .replace(/```json[\s\S]*?```/g, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\{[^{}]*"suggestedProductIds"[^{}]*\}/g, "")
    // Strip trailing announcements like "Here's the JSON block:" (EN + RU)
    .replace(/(here'?s|here is)\s+(the\s+)?json\s*(block|data)?\s*:?\s*$/gim, "")
    .replace(/вот\s+(json|джсон)[^\n]*:?\s*$/gim, "")
    // Strip stray "**Suggested ProductIds:** [...]" / "**StyleKeywords:** [...]"
    .replace(/\*?\*?Suggested\s*Product\s*Ids?\*?\*?\s*:?\s*\[[^\]]*\]/gi, "")
    .replace(/\*?\*?Style\s*Keywords?\*?\*?\s*:?\s*\[[^\]]*\]/gi, "")
    // Strip any remaining UUID-like strings
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "")
    // Collapse 3+ newlines and trailing whitespace
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function renderMarkdown(text: string): React.ReactNode[] {
  const lines = text.split("\n");
  return lines.map((line, li) => {
    // Replace **text** with <strong>
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    const nodes = parts.map((part, pi) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={pi}>{part.slice(2, -2)}</strong>;
      }
      return <span key={pi}>{part}</span>;
    });
    return (
      <span key={li}>
        {nodes}
        {li < lines.length - 1 && <br />}
      </span>
    );
  });
}

// ── Builder URL builder ───────────────────────────────────────────────────────

/** The pieces "Build this look" opens, by the builder's own slot groups (lib/builder-slots). */
function lookPieces(products: Product[]): Product[] {
  return builderSlots(products).map(({ piece }) => piece);
}

function buildLookUrl(products: Product[]): string {
  const params = builderSlots(products).map(({ slot, piece }) => `${slot}=${encodeURIComponent(piece.id)}`);
  return params.length > 0 ? `/builder?${params.join("&")}` : "/builder";
}

// ── Words ─────────────────────────────────────────────────────────────────────

/**
 * The stylist's own words (G2-114): buttons, labels, the greeting, the quick
 * replies and the errors the page writes. What the AI answers is its own and
 * is not translated here; the server's limit sentences are English, so in
 * Ukrainian the window says them by the reply's `code`.
 */
type Surface = StylistDrawerProps["surface"];
const STYLIST = defineDict({
  en: {
    quickReplies: {
      builder: ["Warmer", "Sharper", "Under $500", "Complete my look"],
      product: ["What goes with this?", "How to style it?", "Similar pieces", "Build an outfit"],
      browse: ["Minimal looks", "What's trending?", "Under $500", "Complete an outfit"],
    } as Record<Surface, readonly string[]>,
    greeting: "Hi! I'm your AI Stylist. Tell me what vibe you're going for, or pick a prompt below.",
    greetingFor: (name: React.ReactNode, brand: React.ReactNode): React.ReactNode => (
      <>Hi! I&apos;m your AI Stylist. I can help you style the {name} by {brand} — ask me what goes with it, how to wear it, or for outfit ideas.</>
    ),
    surface: { builder: "Builder", browse: "Browse", product: "Product" } as Record<string, string>,
    ago: (mins: number) => {
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`;
    },
    /** A limit reply: English shows the server's sentence. */
    limitError: ((_code: unknown, serverText: unknown) =>
      typeof serverText === "string" && serverText ? serverText : "You've reached your daily message limit. Upgrade for more.") as
      (code: unknown, serverText: unknown, limit: unknown) => string,
    notSetUp: "AI Stylist isn't set up yet. An admin needs to configure the AI provider token.",
    noReply: "Here are some options that might work.",
    failed: "Something went wrong. Please try again.",
    dialog: "AI Stylist chat",
    title: "Stylist",
    online: "Online",
    newChat: "New chat",
    backToChat: "Back to chat",
    history: "Chat history",
    close: "Close stylist",
    dailyMessages: "Daily messages",
    left: (remaining: number, limit: number) => `${remaining} of ${limit} left today`,
    upgrade: "Upgrade",
    past: "Past conversations",
    loading: "Loading…",
    noHistory: "No saved conversations yet.",
    you: "You: ",
    messages: (n: number) => `${n} ${n === 1 ? "message" : "messages"}`,
    signUp: "Sign up or sign in",
    buildLook: "Build this look",
    lookPieces: (n: number) => `${n} ${n === 1 ? "piece" : "pieces"} · Opens in the builder`,
    ask: "Ask your stylist…",
    askLabel: "Ask your stylist",
    send: "Send",
  },
  uk: {
    quickReplies: {
      builder: ["Тепліше", "Строгіше", "До $500", "Доповнити образ"],
      product: ["З чим це носити?", "Як це стилізувати?", "Схожі речі", "Зібрати образ"],
      browse: ["Мінімалістичні образи", "Що зараз у тренді?", "До $500", "Доповнити образ"],
    },
    greeting: "Привіт! Я ваш AI-стиліст. Розкажіть, який настрій шукаєте, або оберіть підказку нижче.",
    greetingFor: (name: React.ReactNode, brand: React.ReactNode): React.ReactNode => (
      <>Привіт! Я ваш AI-стиліст. Допоможу підібрати образ до {name} від {brand} — запитайте, з чим це поєднати, як носити, або попросіть ідеї образів.</>
    ),
    surface: { builder: "Конструктор", browse: "Каталог", product: "Товар" },
    ago: (mins: number) => {
      if (mins < 60) return `${mins} хв тому`;
      const hrs = Math.floor(mins / 60);
      return hrs < 24 ? `${hrs} год тому` : `${Math.floor(hrs / 24)} дн тому`;
    },
    limitError: (code: unknown, _serverText: unknown, limit: unknown): string => {
      if (code === "too_fast") return "Забагато повідомлень поспіль — зачекайте трохи й спробуйте знову.";
      if (code === "guest_limit") return "Безкоштовні повідомлення на сьогодні закінчились. Увійдіть, щоб продовжити розмову зі стилістом.";
      if (code === "daily_limit" && typeof limit === "number") {
        return `Ви використали всі ${limit} ${pluralUk(limit, "повідомлення", "повідомлення", "повідомлень")} на сьогодні. Перейдіть на вищий тариф, щоб отримати більше.`;
      }
      return "Повідомлення на сьогодні закінчились. Перейдіть на вищий тариф, щоб отримати більше.";
    },
    notSetUp: "AI-стиліст ще не налаштований.",
    noReply: "Ось кілька варіантів, які можуть підійти.",
    failed: "Щось пішло не так. Спробуйте ще раз.",
    dialog: "Чат з AI-стилістом",
    title: "Стиліст",
    online: "Онлайн",
    newChat: "Новий чат",
    backToChat: "Назад до чату",
    history: "Історія чатів",
    close: "Закрити стиліста",
    dailyMessages: "Повідомлення на сьогодні",
    left: (remaining: number, limit: number) => `Лишилось ${remaining} з ${limit} на сьогодні`,
    upgrade: "Більше",
    past: "Минулі розмови",
    loading: "Завантаження…",
    noHistory: "Збережених розмов ще немає.",
    you: "Ви: ",
    messages: (n: number) => `${n} ${pluralUk(n, "повідомлення", "повідомлення", "повідомлень")}`,
    signUp: "Зареєструватися або увійти",
    buildLook: "Зібрати цей образ",
    lookPieces: (n: number) => `${n} ${pluralUk(n, "річ", "речі", "речей")} · Відкриється в конструкторі`,
    ask: "Запитайте стиліста…",
    askLabel: "Запитати стиліста",
    send: "Надіслати",
  },
});

/**
 * The greeting is a placeholder message: its words are drawn in the reader's
 * language when it is shown (`id === "welcome"`), so a chat kept from before a
 * language switch greets in the new one.
 */
function makeWelcome(): ChatMessage {
  return { id: "welcome", role: "assistant", text: "" };
}

function minutesAgo(iso: string): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}

// ── Floating window geometry ──────────────────────────────────────────────────

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Edge/corner being dragged, or "move" for a whole-window drag. */
type Gesture = "move" | "n" | "s" | "e" | "w" | "nw" | "ne" | "sw" | "se";

const WIN_MIN_W = 320;
const WIN_MIN_H = 280;
const WIN_DEFAULT_W = 380;
/** Matches the docked panel's old offsets so the window opens where users expect it. */
const WIN_MARGIN = 16;
const WIN_TOP = 72;
const WIN_BOTTOM_GAP = 88;

/** Where the window sits before the user has moved it — the old docked position. */
function defaultRect(): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(WIN_DEFAULT_W, Math.max(WIN_MIN_W, vw - WIN_MARGIN * 2));
  const height = Math.max(WIN_MIN_H, vh - WIN_TOP - WIN_BOTTOM_GAP);
  return { x: Math.max(0, vw - width - WIN_MARGIN), y: WIN_TOP, width, height };
}

/** Keep the whole window on screen so it can never be dragged out of reach. */
function clampRect(r: Rect): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(Math.max(r.width, WIN_MIN_W), vw);
  const height = Math.min(Math.max(r.height, WIN_MIN_H), vh);
  return {
    width,
    height,
    x: Math.min(Math.max(r.x, 0), Math.max(0, vw - width)),
    y: Math.min(Math.max(r.y, 0), Math.max(0, vh - height)),
  };
}

/**
 * Apply a pointer delta to the rect the gesture started from. Resizing from a
 * top/left edge anchors the opposite edge, so the window grows in place instead
 * of drifting once it hits its minimum size.
 */
function applyGesture(start: Rect, gesture: Gesture, dx: number, dy: number): Rect {
  if (gesture === "move") return { ...start, x: start.x + dx, y: start.y + dy };

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let { x, y, width, height } = start;

  if (gesture.includes("e")) {
    width = Math.max(WIN_MIN_W, Math.min(start.width + dx, vw - start.x));
  }
  if (gesture.includes("s")) {
    height = Math.max(WIN_MIN_H, Math.min(start.height + dy, vh - start.y));
  }
  if (gesture.includes("w")) {
    const right = start.x + start.width;
    width = Math.max(WIN_MIN_W, Math.min(start.width - dx, right));
    x = right - width;
  }
  if (gesture.includes("n")) {
    const bottom = start.y + start.height;
    height = Math.max(WIN_MIN_H, Math.min(start.height - dy, bottom));
    y = bottom - height;
  }

  return { x, y, width, height };
}

/** Edges first, corners last, so a corner wins where the two overlap. */
const RESIZE_HANDLES: readonly { dir: Gesture; className: string; cursor: string }[] = [
  { dir: "n", className: "top-0 left-0 right-0 h-1.5", cursor: "ns-resize" },
  { dir: "s", className: "bottom-0 left-0 right-0 h-1.5", cursor: "ns-resize" },
  { dir: "w", className: "top-0 bottom-0 left-0 w-1.5", cursor: "ew-resize" },
  { dir: "e", className: "top-0 bottom-0 right-0 w-1.5", cursor: "ew-resize" },
  { dir: "nw", className: "top-0 left-0 w-3 h-3", cursor: "nwse-resize" },
  { dir: "ne", className: "top-0 right-0 w-3 h-3", cursor: "nesw-resize" },
  { dir: "sw", className: "bottom-0 left-0 w-3 h-3", cursor: "nesw-resize" },
  { dir: "se", className: "bottom-0 right-0 w-3 h-3", cursor: "nwse-resize" },
];

// ── Props ─────────────────────────────────────────────────────────────────────

export interface StylistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  surface: "builder" | "browse" | "product";
  position?: "fixed" | "absolute";
  selection?: Partial<Record<string, Product>>;
  onSelectProduct?: (product: Product) => void;
  focusProduct?: Product;
  browseContext?: BrowseContext;
  /**
   * A message put in the input, not sent: the shopper sends it as it is or
   * edits it first. The onboarding wizard's question about the first look
   * (G2-24). Put in once per distinct value.
   */
  draft?: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function StylistDrawer({
  isOpen,
  onClose,
  surface,
  position = "fixed",
  selection,
  onSelectProduct,
  focusProduct,
  browseContext,
  draft,
}: StylistDrawerProps) {
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    if (typeof window === "undefined") return [makeWelcome()];
    try {
      const stored = sessionStorage.getItem("stylist_chat_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [makeWelcome()];
  });
  const [chatInput, setChatInput] = useState(draft ?? "");
  // A new draft replaces the input once (adjusting state on a prop change, in
  // render — no effect, no extra render).
  const [draftShown, setDraftShown] = useState(draft);
  if (draft !== draftShown) {
    setDraftShown(draft);
    if (draft) setChatInput(draft);
  }
  const [chatLoading, setChatLoading] = useState(false);
  const t = useDict(STYLIST);
  const shop = useDict(SHOP);
  const { locale } = useLocale();
  const [view, setView] = useState<"chat" | "history">("chat");
  const { formatPrice } = useCurrency();
  const toUsd = useToUsd();
  const { isLoggedIn, signUp } = useAuth();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [dailyLimit, setDailyLimit] = useState<number | null>(null);
  const chatThreadRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Floating window ───────────────────────────────────────────────────────
  // Only the site-wide (`fixed`) drawer becomes a window, and only from md up:
  // below that it stays the modal bottom sheet, where a draggable window would
  // be unusable. Read the query eagerly so the sheet never flashes on desktop.
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches
  );
  const [rect, setRect] = useState<Rect | null>(null);
  const [isGesturing, setIsGesturing] = useState(false);
  const gestureRef = useRef<{ gesture: Gesture; pointerId: number; startX: number; startY: number; start: Rect } | null>(null);

  const isWindow = position === "fixed" && isDesktop;
  // Materialised lazily: until the user drags, the window simply renders at the
  // position the docked panel used to occupy.
  const winRect = isWindow ? rect ?? defaultRect() : null;

  useEffect(() => { if (isOpen) track("stylist_open", { surface }); }, [isOpen, surface]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // A shrinking viewport must not strand the window off screen.
  useEffect(() => {
    if (!isWindow) return;
    const onResize = () => setRect((prev) => clampRect(prev ?? defaultRect()));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [isWindow]);

  // Suppress text selection for the duration of a drag/resize.
  useEffect(() => {
    if (!isGesturing) return;
    const prev = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    return () => { document.body.style.userSelect = prev; };
  }, [isGesturing]);

  const beginGesture = useCallback((e: React.PointerEvent, gesture: Gesture) => {
    if (e.button !== 0) return;
    const start = clampRect(rect ?? defaultRect());
    gestureRef.current = { gesture, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, start };
    setRect(start);
    setIsGesturing(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  }, [rect]);

  const onGestureMove = useCallback((e: React.PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    setRect(clampRect(applyGesture(g.start, g.gesture, e.clientX - g.startX, e.clientY - g.startY)));
  }, []);

  const endGesture = useCallback((e: React.PointerEvent) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    setIsGesturing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }, []);

  // The header doubles as the title bar — but its buttons still have to click.
  const onHeaderPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input, textarea")) return;
    beginGesture(e, "move");
  }, [beginGesture]);

  // Keyboard (G2-138): on open focus goes to the "Ask your stylist" field, Tab
  // and Shift+Tab cycle inside, Escape closes and gives focus back to the
  // button that opened the stylist. The shared hook skips disabled controls —
  // the drawer's own trap counted the disabled Send button as the last stop, so
  // Tab from the field left the window.
  useDialogFocus(isOpen, { containers: [drawerRef], initialFocus: inputRef, onEscape: onClose });

  // The field is disabled while a reply is on its way, which drops focus to
  // <body>; when the reply lands, put it back so the visitor can type on.
  const prevLoading = useRef(false);
  useEffect(() => {
    const wasLoading = prevLoading.current;
    prevLoading.current = chatLoading;
    if (!isOpen || !wasLoading || chatLoading) return;
    const active = document.activeElement;
    if (!active || active === document.body) inputRef.current?.focus({ preventScroll: true });
  }, [chatLoading, isOpen]);

  // Only an account has a count to show; a guest's limit comes with each chat
  // reply, so the stylist opening for a guest makes no request here (G2-90).
  useEffect(() => {
    if (!isOpen || !isLoggedIn) return;
    fetch("/api/stylist/usage")
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        if (data.remaining !== undefined) setRemaining(data.remaining as number | null);
        if (data.limit !== undefined) setDailyLimit(data.limit as number | null);
      })
      .catch(() => {});
  }, [isOpen, isLoggedIn]);
  const chipsRef = useRef<HTMLDivElement>(null);
  const chipsDrag = useRef({ active: false, startX: 0, scrollLeft: 0 });

  const onChipsMouseDown = useCallback((e: React.MouseEvent) => {
    const el = chipsRef.current;
    if (!el) return;
    chipsDrag.current = { active: true, startX: e.pageX - el.offsetLeft, scrollLeft: el.scrollLeft };
    el.style.cursor = "grabbing";
  }, []);

  const onChipsMouseMove = useCallback((e: React.MouseEvent) => {
    const el = chipsRef.current;
    if (!el || !chipsDrag.current.active) return;
    e.preventDefault();
    el.scrollLeft = chipsDrag.current.scrollLeft - (e.pageX - el.offsetLeft - chipsDrag.current.startX);
  }, []);

  const onChipsMouseUp = useCallback(() => {
    chipsDrag.current.active = false;
    if (chipsRef.current) chipsRef.current.style.cursor = "grab";
  }, []);

  // Lock background scroll while the mobile bottom sheet is open (desktop side
  // panel leaves the page scrollable so users can keep browsing while chatting).
  // Pin the body with a saved offset rather than plain `overflow: hidden`:
  // hiding overflow makes the body non-scrollable, which clamps the scroll
  // position to 0 and dumps the page to the top when the sheet closes.
  useEffect(() => {
    if (!isOpen || position !== "fixed") return;
    if (typeof window === "undefined" || !window.matchMedia("(max-width: 767px)").matches) return;
    const body = document.body;
    const scrollY = window.scrollY;
    const prev = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    };
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    return () => {
      body.style.overflow = prev.overflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      window.scrollTo(0, scrollY);
    };
  }, [isOpen, position]);

  const contextId = focusProduct?.id ?? "";

  const startNewChat = () => {
    const fresh = [makeWelcome()];
    setChatMessages(fresh);
    setChatInput("");
    setView("chat");
    try { sessionStorage.removeItem("stylist_chat_v1"); } catch {}
  };

  // Load chat sessions for history panel
  const loadSessions = () => {
    if (sessionsLoading) return;
    setSessionsLoading(true);
    fetch("/api/stylist/chat/sessions")
      .then(r => r.ok ? r.json() : { sessions: [] })
      .then(data => setSessions(Array.isArray(data.sessions) ? data.sessions : []))
      .catch(() => setSessions([]))
      .finally(() => setSessionsLoading(false));
  };

  const switchToHistory = () => {
    setView("history");
    loadSessions();
  };

  // Load a past session into the chat view
  const loadSession = (s: ChatSession) => {
    fetch(`/api/stylist/chat/history?surface=${encodeURIComponent(s.surface)}&context_id=${encodeURIComponent(s.contextId)}`)
      .then(r => r.ok ? r.json() : null)
      .then(async data => {
        if (Array.isArray(data?.messages) && data.messages.length > 0) {
          // Suggestions are stored as ids: fetch their cards.
          const messages = data.messages as ChatMessage[];
          const ids = messages.flatMap(m =>
            m.role === "assistant" && Array.isArray(m.suggestions) ? (m.suggestions as unknown as string[]) : [],
          );
          const cards = ids.length ? await cardsByIds(ids).catch(() => new Map<string, Product>()) : new Map<string, Product>();
          const hydrated: ChatMessage[] = messages.map((m: ChatMessage) => {
            if (m.role === "assistant" && Array.isArray(m.suggestions)) {
              return {
                ...m,
                suggestions: (m.suggestions as unknown as string[])
                  .map((id: string) => cards.get(id))
                  .filter((p): p is Product => p != null),
              };
            }
            return m;
          });
          setChatMessages([makeWelcome(), ...hydrated]);
        }
        setView("chat");
      })
      .catch(() => setView("chat"));
  };

  // Persist history after each AI reply. The server keeps the last
  // MAX_SAVED_MESSAGES and only product ids under a reply; it refuses a stylist
  // reply it did not give itself (src/lib/stylist-history.ts).
  const saveHistory = (messages: ChatMessage[]) => {
    const toSave = messages
      .filter(m => m.id !== "welcome" && !m.isError)
      .slice(-MAX_SAVED_MESSAGES)
      .map(m => ({
        id: m.id,
        role: m.role,
        text: m.text,
        ...(m.suggestions && m.suggestions.length > 0 ? { suggestions: m.suggestions.map(p => p.id) } : {}),
      }));
    if (toSave.length === 0) return;
    fetch("/api/stylist/chat/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ surface, context_id: contextId, messages: toSave }),
    }).catch(() => {});
  };

  // Persist messages to sessionStorage so chat survives page navigation
  useEffect(() => {
    try { sessionStorage.setItem("stylist_chat_v1", JSON.stringify(chatMessages)); } catch {}
  }, [chatMessages]);

  // Auto-scroll
  useEffect(() => {
    if (chatThreadRef.current) {
      chatThreadRef.current.scrollTop = chatThreadRef.current.scrollHeight;
    }
  }, [chatMessages, chatLoading]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || chatLoading) return;
    const userMsg: ChatMessage = { id: `msg-${Date.now()}`, role: "user", text: text.trim() };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput("");
    setChatLoading(true);

    try {
      const conversationHistory = chatMessages
        .filter(m => m.id !== "welcome" && !m.isError)
        .map(m => ({ role: m.role as "user" | "assistant", content: m.text }))
        .slice(-20);

      const currentOutfit: Record<string, OutfitPiece> = selection
        ? Object.fromEntries(
            Object.entries(selection)
              .filter(([, p]) => p != null)
              .map(([slot, p]) => [slot, {
                slot, productId: p!.id, name: p!.name, brand: p!.brand,
                priceMin: p!.priceMin, styleKeywords: p!.styleKeywords, category: p!.category,
              }])
          )
        : {};

      const focusOutfitPiece: OutfitPiece | undefined = focusProduct
        ? { slot: "focus", productId: focusProduct.id, name: focusProduct.name,
            brand: focusProduct.brand, priceMin: focusProduct.priceMin,
            styleKeywords: focusProduct.styleKeywords, category: focusProduct.category }
        : undefined;

      const res = await fetch("/api/stylist/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userMessage: text.trim(),
          conversationHistory,
          currentOutfit,
          surface,
          // The interface language: the server answers in it (G2-148).
          locale,
          ...(focusOutfitPiece && { focusProduct: focusOutfitPiece }),
          ...(browseContext && { browseContext }),
        }),
      });

      const json = await res.json();

      if (res.status === 429) {
        setChatMessages(prev => [...prev, {
          id: `msg-${Date.now()}-ai`,
          role: "assistant",
          text: t.limitError(json.code, json.error, json.limit),
          isError: true,
          ...(!isLoggedIn && { askSignUp: true as const }),
        }]);
        if (json.remaining !== undefined) setRemaining(json.remaining as number);
        return;
      }

      if (res.status === 501) {
        setChatMessages(prev => [...prev, {
          id: `msg-${Date.now()}-ai`,
          role: "assistant",
          text: t.notSetUp,
          isError: true,
        }]);
        return;
      }

      if (!res.ok) throw new Error(`Request failed: ${res.status}`);

      // Update usage counters
      if (json.remaining !== undefined) setRemaining(json.remaining as number | null);
      if (json.limit !== undefined) setDailyLimit(json.limit as number | null);

      // The suggested pieces' catalogue cards (photos, colours, stores); the
      // API's own short description of a piece stands in for one not found.
      type ApiProduct = { id: string; name: string; brand: string; category: string; priceMin: number; currency: string; imageUrl: string; styleKeywords: string[] };
      const apiProducts: ApiProduct[] = Array.isArray(json.suggestedProducts) ? json.suggestedProducts : [];
      const suggestedIds: string[] = apiProducts.length > 0
        ? apiProducts.map(ap => ap.id)
        : Array.isArray(json.suggestedProductIds) ? (json.suggestedProductIds as string[]) : [];
      const cards = suggestedIds.length
        ? await cardsByIds(suggestedIds).catch(() => new Map<string, Product>())
        : new Map<string, Product>();
      let finalSuggestions: Product[];
      if (apiProducts.length > 0) {
        finalSuggestions = apiProducts.map(ap => {
          const local = cards.get(ap.id);
          if (local) return local;
          return {
            id: ap.id, name: ap.name, brand: ap.brand as Product["brand"],
            category: ap.category as Product["category"],
            priceMin: ap.priceMin, priceMax: ap.priceMin,
            currency: ap.currency, imageUrl: ap.imageUrl, images: [ap.imageUrl],
            styleKeywords: ap.styleKeywords as Product["styleKeywords"],
            description: "", colors: [], sizes: [], material: "",
            retailers: [], isNew: false, isSaved: false,
          } as Product;
        });
      } else {
        // Fallback: the cards of the ids, or six pieces in the reply's styles.
        const byId = suggestedIds
          .map((id: string) => cards.get(id))
          .filter((p): p is Product => p != null);
        const keywords = (json.styleKeywords as string[] ?? []);
        finalSuggestions = byId.length > 0
          ? byId
          : keywords.length > 0
            ? await firstCards({ surface: "browse", styles: keywords }, 6).catch(() => [])
            : [];
      }

      const aiMsg: ChatMessage = {
        id: `msg-${Date.now()}-ai`,
        role: "assistant",
        text: json.reply ?? t.noReply,
        suggestions: finalSuggestions.length > 0 ? finalSuggestions : undefined,
      };
      setChatMessages(prev => [...prev, aiMsg]);
      saveHistory([...chatMessages.filter(m => m.id !== "welcome" && !m.isError), userMsg, aiMsg]);
    } catch {
      setChatMessages(prev => [...prev, {
        id: `msg-${Date.now()}-ai`,
        role: "assistant",
        text: t.failed,
        isError: true,
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  if (!isOpen) return null;

  const positionClasses = position === "absolute"
    ? "absolute top-0 right-0 bottom-0 z-20 w-full md:w-[380px]"
    : isWindow
    // Geometry comes from `winRect` — no edge offsets to fight with it.
    ? "fixed z-[60] rounded-2xl overflow-hidden"
    // Phone: a full-height sheet under the top bar, over the tab bar.
    : "fixed top-14 bottom-0 left-0 right-0 z-[60] w-full rounded-t-3xl md:top-[72px] md:bottom-[88px] md:left-auto md:right-4 md:w-[380px] md:h-auto md:rounded-2xl md:overflow-hidden";

  const quickReplies = t.quickReplies[surface];

  const showUsage = dailyLimit !== null && remaining !== null;
  const usageWarning = showUsage && remaining <= 5;
  const pctLeft = showUsage ? Math.round((remaining! / dailyLimit!) * 100) : 100;

  return (
    <>
      {/* Mobile backdrop */}
      {position === "fixed" && (
        <div
          className="md:hidden fixed inset-0 z-[55] bg-black/60 backdrop-blur-sm"
          style={{ animation: "overlayIn 0.2s ease forwards" }}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
    <div
      ref={drawerRef}
      role="dialog"
      // A floating window leaves the rest of the page usable, so it isn't modal.
      aria-modal={position === "fixed" && !isWindow}
      aria-label={t.dialog}
      className={`${positionClasses} bg-[var(--surface)] md:bg-[var(--background)] md:border md:border-[var(--border-strong)] flex flex-col stylist-drawer-animate`}
      style={{
        boxShadow: isWindow ? "0 8px 40px rgba(0,0,0,0.22), 0 2px 12px rgba(0,0,0,0.12)" : undefined,
        ...(winRect && { left: winRect.x, top: winRect.y, width: winRect.width, height: winRect.height }),
      }}
    >
      {/* Mobile drag handle */}
      {position === "fixed" && (
        <div className="md:hidden flex justify-center pt-2 shrink-0">
          <div className="w-9 h-1 rounded-full bg-[var(--border-strong)]" />
        </div>
      )}
      {/* ── Header (doubles as the window title bar) ───────────────────────── */}
      <div
        className={`pl-4 pr-1.5 py-1.5 md:px-5 md:py-4 md:border-b md:border-[var(--border)] flex items-center justify-between shrink-0 ${isWindow ? "cursor-move select-none" : ""}`}
        style={isWindow ? { touchAction: "none" } : undefined}
        onPointerDown={isWindow ? onHeaderPointerDown : undefined}
        onPointerMove={isWindow ? onGestureMove : undefined}
        onPointerUp={isWindow ? endGesture : undefined}
        onPointerCancel={isWindow ? endGesture : undefined}
      >
        <div className="flex items-center gap-2.5 md:gap-3">
          <div className="w-9 h-9 rounded-full bg-[var(--foreground)] text-[var(--background)] flex items-center justify-center text-[14px] font-bold">
            G
          </div>
          <div>
            <p className="text-[16px] md:text-[13px] font-semibold text-[var(--foreground)]">{t.title}</p>
            <p className="text-[12px] md:text-[10px] text-[var(--foreground-muted)] md:text-[var(--foreground-subtle)] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
              {t.online}
            </p>
          </div>
        </div>

        <div className="flex items-center md:gap-2">
          {/* New chat button */}
          <button
            onClick={startNewChat}
            title={t.newChat}
            aria-label={t.newChat}
            className="w-11 h-11 md:w-8 md:h-8 rounded-full flex items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors"
          >
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="max-md:w-[18px] max-md:h-[18px]">
              <path d="M7 1H3a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7" />
              <path d="M11 1l2 2-5 5H6V6l5-5Z" />
            </svg>
          </button>
          {/* History icon toggle */}
          <button
            onClick={view === "history" ? () => setView("chat") : switchToHistory}
            title={view === "history" ? t.backToChat : t.history}
            aria-label={view === "history" ? t.backToChat : t.history}
            className={`w-11 h-11 md:w-8 md:h-8 rounded-full flex items-center justify-center transition-colors ${
              view === "history"
                ? "text-[var(--foreground)] bg-[var(--fg-overlay-05)]"
                : "text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)]"
            }`}
          >
            {view === "history" ? (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="max-md:w-[18px] max-md:h-[18px]">
                <path d="M9 2L4 7L9 12" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="max-md:w-[18px] max-md:h-[18px]">
                <circle cx="7" cy="7" r="5.5" />
                <path d="M7 4.5V7l1.5 1.5" />
              </svg>
            )}
          </button>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="w-11 h-11 md:w-8 md:h-8 rounded-full flex items-center justify-center text-[var(--foreground-muted)] hover:text-[var(--foreground)] hover:bg-[var(--fg-overlay-05)] transition-colors text-lg leading-none"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="md:hidden">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
            <span aria-hidden="true" className="hidden md:inline">×</span>
          </button>
        </div>
      </div>

      {/* ── Usage bar ─────────────────────────────────────────────────────── */}
      {showUsage && (
        <div className="px-4 py-2 md:px-5 md:py-2.5 md:border-b md:border-[var(--border)] shrink-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className="max-md:text-[12px] md:font-mono md:text-[8px] md:tracking-[0.1em] md:uppercase text-[var(--foreground-muted)]">
              {t.dailyMessages}
            </span>
            <span className={`max-md:text-[12px] md:font-mono md:text-[8px] md:tracking-[0.08em] ${usageWarning ? "text-amber-500" : "text-[var(--foreground-subtle)]"}`}>
              {t.left(remaining!, dailyLimit!)}
              {usageWarning && (
                <Link href="/plans" className="ml-2 underline hover:no-underline">
                  {t.upgrade}
                </Link>
              )}
            </span>
          </div>
          <div className="h-[2px] bg-[var(--border)] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-colors duration-500 ${
                pctLeft > 50
                  ? "bg-[var(--foreground)]"
                  : pctLeft > 20
                  ? "bg-amber-400"
                  : "bg-red-400"
              }`}
              style={{ width: `${pctLeft}%` }}
            />
          </div>
        </div>
      )}

      {/* ── History panel ─────────────────────────────────────────────────── */}
      {view === "history" && (
        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
          <div className="px-4 pt-3 md:px-5 md:pt-4 pb-2">
            <p className="max-md:text-[13px] md:font-mono md:text-[9px] md:tracking-[0.16em] md:uppercase text-[var(--foreground-muted)] mb-3 md:mb-4">
              {t.past}
            </p>
            {sessionsLoading ? (
              <p className="text-[14px] md:text-xs text-[var(--foreground-subtle)] text-center py-8">{t.loading}</p>
            ) : sessions.length === 0 ? (
              <p className="text-[14px] md:text-xs text-[var(--foreground-subtle)] text-center py-8">
                {t.noHistory}
              </p>
            ) : (
              // Phone: one plaque of rows (§12.11); desktop: separate bordered cards.
              <div className="flex flex-col md:gap-px max-md:rounded-2xl max-md:bg-[var(--fg-overlay-05)] max-md:overflow-hidden">
                {sessions.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => loadSession(s)}
                    className="w-full text-left px-4 py-3.5 md:px-3 md:py-3 md:rounded-xl md:border md:border-[var(--border)] md:hover:border-[var(--border-strong)] md:hover:bg-[var(--surface)] max-md:not-first:shadow-[inset_0_1px_0_var(--border)] transition-colors group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="max-md:text-[14px] max-md:font-medium max-md:text-[var(--foreground)] md:font-mono md:text-[9px] md:tracking-[0.12em] md:uppercase md:text-[var(--foreground-muted)] md:group-hover:text-[var(--foreground)] transition-colors">
                        {t.surface[s.surface] ?? s.surface}
                      </span>
                      <span className="max-md:text-[12px] md:font-mono md:text-[8px] text-[var(--foreground-subtle)]">
                        {(() => { const m = minutesAgo(s.updatedAt); return m === null ? "" : t.ago(m); })()}
                      </span>
                    </div>
                    {s.lastText && (
                      <p className="text-[14px] md:text-[11px] max-md:text-[var(--foreground-muted)] md:text-[var(--foreground)] line-clamp-2 leading-snug">
                        {s.lastRole === "user" ? t.you : ""}<span translate="no">{s.lastText}</span>
                      </p>
                    )}
                    <p className="text-[12px] md:text-[9px] text-[var(--foreground-subtle)] mt-1">
                      {t.messages(s.messageCount)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Chat view ─────────────────────────────────────────────────────── */}
      {view === "chat" && (
        <>
          {/* Thread */}
          <div
            ref={chatThreadRef}
            className="flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-4 md:py-4 flex flex-col gap-2.5 md:gap-3 min-h-0"
          >
            {chatMessages.map(msg => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                {/* Bubble — phone: 15 px text, soft fill instead of a border */}
                <div
                  className={`max-w-[88%] px-3.5 py-[11px] text-[15px] leading-[1.4] md:px-4 md:py-2.5 md:text-[12px] md:leading-relaxed max-md:border-0 ${
                    msg.role === "user"
                      ? "bg-[var(--foreground)] text-[var(--background)] rounded-[18px] rounded-br-md md:rounded-2xl md:rounded-br-sm"
                      : msg.isError
                      ? "bg-red-500/8 border border-red-400/30 text-[var(--foreground)] rounded-[18px] rounded-bl-md md:rounded-2xl md:rounded-bl-sm"
                      : "bg-[var(--fg-overlay-08)] md:bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground)] rounded-[18px] rounded-bl-md md:rounded-2xl md:rounded-bl-sm"
                  }`}
                >
                  {msg.id === "welcome"
                    ? focusProduct
                      ? t.greetingFor(<span translate="no">{focusProduct.name}</span>, <span translate="no">{focusProduct.brand}</span>)
                      : t.greeting
                    // The visitor's and the AI's words are theirs, not the page's.
                    : msg.role === "assistant" && !msg.isError
                    ? <span translate="no">{renderMarkdown(cleanReplyText(msg.text))}</span>
                    : msg.isError
                    ? msg.text
                    : <span translate="no">{msg.text}</span>}
                </div>

                {/* A guest out of free messages: the way on is an account (G2-90).
                    Phone — the primary pill of §12.9 at strip height; desktop —
                    the compact primary of §5.3. */}
                {msg.askSignUp && !isLoggedIn && (
                  <button
                    type="button"
                    onClick={() => signUp("chat")}
                    className="h-11 px-5 rounded-full text-[15px] font-semibold md:h-9 md:px-4 md:rounded-xl md:text-[11px] md:tracking-[0.1em] md:uppercase bg-[var(--foreground)] text-[var(--background)] hover:opacity-90 transition-opacity"
                  >
                    {t.signUp}
                  </button>
                )}

                {/* Suggestion strip */}
                {msg.role === "assistant" && msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="w-full flex flex-col gap-2">
                    <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                      {msg.suggestions.map(product => {
                        const isSelected = Object.values(selection ?? {}).some(p => p?.id === product.id);
                        const cardInner = (
                          <>
                            <div className="w-full aspect-[3/4] overflow-hidden bg-[var(--surface)] md:border md:border-[var(--border)] md:group-hover:border-[var(--foreground)] transition-colors relative rounded-2xl md:rounded-xl">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              {isSelected && (
                                <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--foreground)] flex items-center justify-center">
                                  <svg width="7" height="5" viewBox="0 0 9 7" fill="none">
                                    <path d="M1 3.5L3.5 6L8 1" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                </div>
                              )}
                            </div>
                            <p translate="no" className="text-[12px] md:font-mono md:text-[8px] md:tracking-[0.06em] text-[var(--foreground-muted)] mt-1.5 md:mt-1 truncate w-full text-left leading-none">
                              {product.brand}
                            </p>
                            <p className="text-[13px] md:font-mono md:text-[9px] text-[var(--foreground)] truncate w-full text-left leading-tight mt-0.5">
                              {(() => {
                                // The price the product page shows (lib/price, G2-149).
                                // A piece with no real price says so instead of "$0" (G2-98).
                                const offer = itemPrice(product, toUsd);
                                return hasPrice(offer) ? formatPrice(offer.amount, offer.currency) : shop.noPrice;
                              })()}
                            </p>
                          </>
                        );

                        return onSelectProduct ? (
                          <button
                            key={product.id}
                            onClick={() => onSelectProduct(product)}
                            className="shrink-0 flex flex-col group w-[84px] md:w-[72px]"
                          >
                            {cardInner}
                          </button>
                        ) : (
                          <Link
                            key={product.id}
                            href={`/product/${product.id}`}
                            className="shrink-0 flex flex-col group w-[84px] md:w-[72px]"
                          >
                            {cardInner}
                          </Link>
                        );
                      })}
                    </div>

                    {/* Build this look button — shown whenever suggestions map to a builder slot */}
                    {(() => {
                      const pieces = lookPieces(msg.suggestions);
                      if (pieces.length === 0) return null;
                      const url = buildLookUrl(msg.suggestions);
                      return (
                        <>
                          {/* Phone: the look as a row card (mockup v2 «Б · AI-стилист») */}
                          <Link
                            href={url}
                            className="md:hidden w-full max-w-[300px] h-[72px] rounded-2xl bg-[var(--fg-overlay-08)] flex items-center gap-3 pl-2 pr-3 text-[var(--foreground)]"
                          >
                            <span className="w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-[var(--surface)]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={pieces[0].imageUrl} alt="" className="w-full h-full object-cover" />
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block text-[14px] font-semibold">{t.buildLook}</span>
                              <span className="block mt-0.5 text-[12px] text-[var(--foreground-muted)] truncate">
                                {t.lookPieces(pieces.length)}
                              </span>
                            </span>
                            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--foreground-muted)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                              <path d="M9 6l6 6-6 6" />
                            </svg>
                          </Link>
                          <Link
                            href={url}
                            className="hidden md:inline-flex items-center gap-1.5 self-start border border-[var(--foreground)] text-[var(--foreground)] px-3 py-1.5 rounded-full font-mono text-[9px] tracking-[0.12em] uppercase hover:bg-[var(--foreground)] hover:text-[var(--background)] transition-colors"
                          >
                            <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
                              <path d="M2 2H10V10M2 10L10 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                            </svg>
                            {t.buildLook}
                          </Link>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            ))}

            {/* Typing indicator */}
            {chatLoading && (
              <div className="flex items-start">
                <div className="bg-[var(--fg-overlay-08)] md:bg-[var(--surface)] md:border md:border-[var(--border)] rounded-[18px] rounded-bl-md md:rounded-2xl md:rounded-bl-sm px-4 py-3.5 md:py-3 flex items-center gap-1.5">
                  {[0, 150, 300].map(delay => (
                    <span
                      key={delay}
                      className="w-1.5 h-1.5 rounded-full bg-[var(--foreground-muted)] animate-bounce"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick-reply chips */}
          <div
            ref={chipsRef}
            className="px-4 pt-1 pb-2.5 md:py-3 shrink-0 flex gap-2 overflow-x-auto select-none no-scrollbar"
            style={{ cursor: "grab" }}
            onMouseDown={onChipsMouseDown}
            onMouseMove={onChipsMouseMove}
            onMouseUp={onChipsMouseUp}
            onMouseLeave={onChipsMouseUp}
          >
            {quickReplies.map(reply => (
              <button
                key={reply}
                onClick={() => !chipsDrag.current.active && sendMessage(reply)}
                disabled={chatLoading}
                // Phone: soft chip (§12.10); `after:` stretches the 36 px chip to a 44 px target.
                className="max-md:relative shrink-0 h-9 md:h-auto px-3.5 md:py-1.5 rounded-full bg-[var(--fg-overlay-08)] md:bg-transparent md:border md:border-[var(--border-strong)] text-[13px] md:text-[10px] md:tracking-wide text-[var(--foreground)] md:text-[var(--foreground-muted)] md:hover:border-[var(--foreground)] md:hover:text-[var(--foreground)] max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-1 transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {reply}
              </button>
            ))}
          </div>

          {/* Composer */}
          <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] md:pb-4 md:pt-2 shrink-0 md:border-t md:border-[var(--border)]">
            {/* Phone: a 50 px soft capsule; the border only shows on focus. */}
            <div className={`flex items-center gap-2 h-[50px] md:h-auto rounded-full md:rounded-2xl border pl-[18px] pr-1.5 md:px-3 md:py-2 max-md:bg-[var(--fg-overlay-08)] transition-colors duration-150 ${
              chatLoading ? "border-transparent md:border-[var(--border)] opacity-60" : "border-transparent md:border-[var(--border-strong)] focus-within:border-[var(--foreground)]"
            }`}>
              <input
                ref={inputRef}
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(chatInput); } }}
                placeholder={t.ask}
                aria-label={t.askLabel}
                maxLength={500}
                disabled={chatLoading}
                className="flex-1 max-md:min-w-0 h-8 bg-transparent outline-none max-md:outline-none! text-base md:text-[12px] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] disabled:cursor-not-allowed"
              />
              <button
                onClick={() => sendMessage(chatInput)}
                disabled={!chatInput.trim() || chatLoading}
                aria-label={t.send}
                className="max-md:relative w-[38px] h-[38px] md:w-8 md:h-8 rounded-full flex items-center justify-center bg-[var(--foreground)] text-[var(--background)] shrink-0 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-80 max-md:after:absolute max-md:after:-inset-[3px]"
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="md:hidden">
                  <path d="M12 19V5M6 11l6-6 6 6" />
                </svg>
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" className="hidden md:block">
                  <path d="M14 8L2 2L5 8L2 14L14 8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Resize handles ────────────────────────────────────────────────── */}
      {isWindow && RESIZE_HANDLES.map(h => (
        <div
          key={h.dir}
          aria-hidden="true"
          className={`absolute z-10 ${h.className}`}
          style={{ cursor: h.cursor, touchAction: "none" }}
          onPointerDown={e => beginGesture(e, h.dir)}
          onPointerMove={onGestureMove}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
        />
      ))}
    </div>
    </>
  );
}
