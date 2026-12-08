/**
 * The newcomer's onboarding (G2-24): right after sign-up a five-step wizard at
 * /welcome — styles → a top → a bottom and shoes → how to show it → the look,
 * drawn, saved, with a ready question for the stylist.
 *
 * Whether the wizard was finished or skipped is kept in Clerk
 * `unsafeMetadata.onboarding`, next to `stylePreferences` (lib/style-profile)
 * where the wizard writes the chosen styles. unsafeMetadata is writable from the
 * browser, which is fine here: the flag only decides whether to show a page.
 *
 * Shared by the wizard, the gate that sends a fresh account to it
 * (components/onboarding/OnboardingGate) and the builder, which opens the
 * stylist with the wizard's question.
 */
import type { Gender, StyleKeyword } from "@/lib/types";
import { styleLabel } from "@/lib/style-keywords";

export type OnboardingStatus = "done" | "skipped";

export interface OnboardingState {
  status: OnboardingStatus;
  /** ISO time it was finished or skipped. */
  at: string;
}

/** The wizard's address. */
export const WELCOME_PATH = "/welcome";

/**
 * How long after sign-up an account still counts as new. The gate sends only
 * such an account to the wizard: a shopper who signed up a year ago and never
 * saw it is not pulled into it on their next visit.
 */
export const NEW_ACCOUNT_MS = 30 * 60_000;

/** The stored flag, or null when the wizard was neither finished nor skipped. */
export function readOnboarding(unsafeMetadata: unknown): OnboardingState | null {
  const raw = (unsafeMetadata as { onboarding?: unknown } | null | undefined)?.onboarding;
  if (!raw || typeof raw !== "object") return null;
  const { status, at } = raw as { status?: unknown; at?: unknown };
  if (status !== "done" && status !== "skipped") return null;
  return { status, at: typeof at === "string" ? at : "" };
}

/**
 * Pages the gate never leaves for the wizard: the wizard itself, sign-in and
 * sign-up, the payment funnel (a shopper who signed up to pay must land on the
 * checkout), the legal pages and the studio.
 */
const NO_GATE = ["/welcome", "/login", "/register", "/subscribe", "/plans", "/goo-studio", "/terms", "/privacy", "/refund", "/cookie"];

export function gateApplies(pathname: string): boolean {
  return !NO_GATE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Should a signed-in account be sent to the wizard now? */
export function needsOnboarding(createdAt: Date | number | null | undefined, unsafeMetadata: unknown, now = Date.now()): boolean {
  if (!createdAt) return false;
  const made = new Date(createdAt).getTime();
  if (!Number.isFinite(made) || now - made > NEW_ACCOUNT_MS) return false;
  return readOnboarding(unsafeMetadata) === null;
}

/**
 * Where "Skip" and "Done" lead: back to the page the shopper came from when the
 * gate brought them here (`next`), else home. Only a path on this site — a
 * `next` of "//evil.example" or "https://…" is ignored.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

/**
 * The ready question for the stylist at the end of the wizard: the look the
 * shopper put together and the styles they chose, as one message they can send
 * as it is or edit first.
 */
export function stylistQuestion(
  pieces: { brand: string; name: string }[],
  styles: StyleKeyword[],
  gender: Gender | null,
): string {
  const items = pieces.map((p) => `${p.brand} ${p.name}`.trim()).join(", ");
  const style = styles.length ? ` I like ${styles.map((s) => styleLabel(s).toLowerCase()).join(" and ")} style.` : "";
  const who = gender === "men" ? " for men" : gender === "women" ? " for women" : "";
  return `This is my first look${who}: ${items}.${style} What would you add or change to make it work better?`;
}
