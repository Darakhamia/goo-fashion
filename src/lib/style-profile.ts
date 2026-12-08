import type { StyleKeyword } from "@/lib/types";
import { isStyleKeyword } from "@/lib/style-keywords";

/*
 * The style profile a shopper fills in on /profile, section «My style» (G2-23).
 *
 * Kept in Clerk `unsafeMetadata.stylePreferences`. Until G2-23 nothing read it:
 * the profile saved colours, styles, sizes, body type and budget and the
 * stylist never saw them. Now `/api/stylist/chat` reads it through
 * `sanitizeStylePreferences` and adds it to the USER PROFILE block of the
 * system prompt (`styleProfileLines`).
 *
 * unsafeMetadata is writable from the browser, so the server keeps only known
 * values: colours from the palette, styles from the style list, a body type
 * and a budget from their lists, sizes as short plain text.
 */

export type BodyType = "slim" | "athletic" | "average" | "curvy" | "petite" | "tall";
export type BudgetId = "Entry" | "Mid" | "Premium" | "Luxury";
export type SizeKey = "tops" | "bottoms" | "shoes" | "dresses";

export interface StylePreferences {
  bodyType: BodyType | null;
  budget: BudgetId | null;
  /** Hex values from COLOR_PALETTE, at most MAX_COLORS. */
  selectedColors: string[];
  selectedStyles: StyleKeyword[];
  sizes: Record<SizeKey, string>;
}

export const MAX_COLORS = 6;
const MAX_SIZE_LEN = 16;

export const EMPTY_SIZES: Record<SizeKey, string> = { tops: "", bottoms: "", shoes: "", dresses: "" };

export const EMPTY_STYLE_PREFERENCES: StylePreferences = {
  bodyType: null,
  budget: null,
  selectedColors: [],
  selectedStyles: [],
  sizes: EMPTY_SIZES,
};

// Swatches are data, not interface colour: each one shows the colour it names.
export const COLOR_PALETTE: { name: string; hex: string; light: boolean }[] = [
  { name: "Ivory", hex: "#F5F0E8", light: true },
  { name: "Cream", hex: "#FFFDD0", light: true },
  { name: "Sand", hex: "#C8B89A", light: true },
  { name: "Blush", hex: "#E8B4A0", light: true },
  { name: "Camel", hex: "#C19A6B", light: false },
  { name: "Terracotta", hex: "#C0604A", light: false },
  { name: "Burgundy", hex: "#722F37", light: false },
  { name: "Stone", hex: "#928E85", light: false },
  { name: "Slate", hex: "#708090", light: false },
  { name: "Olive", hex: "#6B6B47", light: false },
  { name: "Forest", hex: "#2D4A2D", light: false },
  { name: "Navy", hex: "#1B2A4A", light: false },
  { name: "Cobalt", hex: "#0047AB", light: false },
  { name: "Charcoal", hex: "#36454F", light: false },
  { name: "Chocolate", hex: "#5C3D2E", light: false },
  { name: "Black", hex: "#0A0A0A", light: false },
];

export const BODY_TYPES: BodyType[] = ["slim", "athletic", "average", "curvy", "petite", "tall"];

/** Typical price of a whole outfit, in US dollars (the catalogue's base currency). */
export const BUDGET_OPTIONS: { id: BudgetId; range: string; min: number; max: number | null }[] = [
  { id: "Entry", range: "$100–400", min: 100, max: 400 },
  { id: "Mid", range: "$400–900", min: 400, max: 900 },
  { id: "Premium", range: "$900–2000", min: 900, max: 2000 },
  { id: "Luxury", range: "$2000+", min: 2000, max: null },
];

export const SIZE_KEYS: SizeKey[] = ["tops", "bottoms", "shoes", "dresses"];

const PALETTE_BY_HEX = new Map(COLOR_PALETTE.map((c) => [c.hex.toUpperCase(), c]));

function cleanText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  // Letters, digits, spaces and the few marks sizes use (EU 38, 28/32, UK 5.5).
  return v.replace(/[^\p{L}\p{N} ./,+-]/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Whatever is stored → only known values. Safe on missing or hostile input. */
export function sanitizeStylePreferences(raw: unknown): StylePreferences {
  if (raw == null || typeof raw !== "object") return EMPTY_STYLE_PREFERENCES;
  const p = raw as Record<string, unknown>;

  const colors = Array.isArray(p.selectedColors)
    ? [...new Set(p.selectedColors.filter((c): c is string => typeof c === "string").map((c) => c.toUpperCase()))]
        .filter((c) => PALETTE_BY_HEX.has(c))
        .map((c) => PALETTE_BY_HEX.get(c)!.hex)
        .slice(0, MAX_COLORS)
    : [];
  const styles = Array.isArray(p.selectedStyles)
    ? [...new Set(p.selectedStyles.filter(isStyleKeyword))]
    : [];
  const bodyType = BODY_TYPES.includes(p.bodyType as BodyType) ? (p.bodyType as BodyType) : null;
  const budget = BUDGET_OPTIONS.some((b) => b.id === p.budget) ? (p.budget as BudgetId) : null;
  const rawSizes = (p.sizes && typeof p.sizes === "object" ? p.sizes : {}) as Record<string, unknown>;
  const sizes = Object.fromEntries(SIZE_KEYS.map((k) => [k, cleanText(rawSizes[k], MAX_SIZE_LEN)])) as Record<SizeKey, string>;

  return { bodyType, budget, selectedColors: colors, selectedStyles: styles, sizes };
}

export function hasStylePreferences(p: StylePreferences): boolean {
  return (
    p.bodyType !== null ||
    p.budget !== null ||
    p.selectedColors.length > 0 ||
    p.selectedStyles.length > 0 ||
    SIZE_KEYS.some((k) => p.sizes[k])
  );
}

/** Lines for the stylist's USER PROFILE block. Empty when nothing is set. */
export function styleProfileLines(p: StylePreferences): string[] {
  const lines: string[] = [];
  if (p.selectedStyles.length) lines.push(`- Favourite styles: ${p.selectedStyles.join(", ")}`);
  if (p.selectedColors.length) {
    const names = p.selectedColors.map((hex) => PALETTE_BY_HEX.get(hex.toUpperCase())?.name).filter(Boolean);
    lines.push(`- Colours they like to wear: ${names.join(", ")} — prefer pieces in these colours when the catalogue has them`);
  }
  if (p.bodyType) lines.push(`- Body type: ${p.bodyType} — choose cuts that flatter it; never comment on the body itself`);
  const sizes = SIZE_KEYS.filter((k) => p.sizes[k]).map((k) => `${k} ${p.sizes[k]}`);
  if (sizes.length) lines.push(`- Sizes: ${sizes.join(", ")} — mention a size only when it helps`);
  const budget = BUDGET_OPTIONS.find((b) => b.id === p.budget);
  if (budget) lines.push(`- Typical budget for a whole outfit: ${budget.range} (USD) — stay near it unless they ask otherwise`);
  return lines;
}
