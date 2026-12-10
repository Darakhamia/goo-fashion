/**
 * The language of Clerk's forms — the sign-in and sign-up pages and the
 * sign-up window (G2-106, docs/wiki/auth-users.md).
 *
 * Clerk takes its text from the `localization` option. English is Clerk's own,
 * so nothing is loaded for it. Ukrainian is Clerk's ready-made pack
 * (`@clerk/localizations`, `ukUA`) with its gaps filled (`clerk-uk.ts`),
 * loaded as a separate chunk only when the visitor has Ukrainian on — an
 * English guest gets no extra byte.
 *
 * The site picks the language on the client after mount (`lib/i18n/locale.ts`),
 * and ClerkProvider sits outside LocaleProvider in the root layout, so the
 * language reaches Clerk the same way the sign-up reason line does: through
 * `__unstable__updateProps`, the call ClerkProvider itself makes when its
 * `localization` prop changes. While Clerk's window code is held back
 * (`clerk-ui-gate.ts`, G2-103) the call is held too and passed on when the
 * window code loads — the core Clerk loads for a guest does not change.
 *
 * Every call sends the whole localization: the language pack with the current
 * reason line laid over it. Clerk replaces `localization` whole, so sending
 * one without the other would drop it.
 */

import type { LocalizationResource } from "@clerk/types";
import type { Locale } from "@/lib/i18n/locale";

type UpdateProps = (props: { options: { localization?: LocalizationResource } }) => Promise<unknown>;

let locale: Locale = "en";
let reasonLine: string | undefined;
let ukPack: Promise<LocalizationResource> | null = null;

function loadUk(): Promise<LocalizationResource> {
  ukPack ??= import("./clerk-uk").then((m) => m.clerkUk);
  // A failed download is retried on the next call instead of sticking.
  ukPack.catch(() => {
    ukPack = null;
  });
  return ukPack;
}

/** The language pack for `locale`; English is Clerk's own (undefined). */
async function packFor(l: Locale): Promise<LocalizationResource | undefined> {
  if (l !== "uk") return undefined;
  return loadUk().catch(() => undefined);
}

function compose(pack: LocalizationResource | undefined): LocalizationResource | undefined {
  if (!reasonLine) return pack;
  const signUp = pack?.signUp;
  return {
    ...pack,
    signUp: { ...signUp, start: { ...signUp?.start, subtitle: reasonLine } },
  };
}

async function push(clerk: unknown): Promise<void> {
  const update = (clerk as { __unstable__updateProps?: UpdateProps }).__unstable__updateProps;
  if (typeof update !== "function") return;
  const l = locale;
  const pack = await packFor(l);
  // A later language switch won while the pack was loading; it pushes its own.
  if (l !== locale) return;
  try {
    await update.call(clerk, { options: { localization: compose(pack) } });
  } catch {
    /* Clerk keeps the text it had; the form still works */
  }
}

/**
 * Switches Clerk's forms to the site's language. Resolves once Clerk has it.
 * A failed pack download leaves the forms in English.
 */
export async function setClerkLocale(clerk: unknown, next: Locale): Promise<void> {
  if (next === locale && next === "en") return;
  locale = next;
  await push(clerk);
}

/**
 * Puts `line` in place of Clerk's sign-up subtitle ("Welcome! Please fill in
 * the details to get started."), or restores it when `line` is undefined.
 * Resolves once Clerk has it — together with the language pack, so a window
 * opened right after is in the site's language from the first frame. It only
 * touches the first step of sign-up — sign-in and the email-code step keep
 * their own text. A failure leaves the stock subtitle; the window still opens.
 */
export async function setSignUpReasonLine(clerk: unknown, line: string | undefined): Promise<void> {
  reasonLine = line;
  await push(clerk);
}
