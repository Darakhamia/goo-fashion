/**
 * How Clerk's forms look on this site: the full-page sign-in and sign-up
 * (`AuthForm`) and the sign-up window a guest gets from a like, "Save look" or
 * the stylist (`signUp` in `auth-context.tsx`, G2-90).
 *
 * Two layers do the Clerk theming, and they are split on purpose:
 *
 * - `elements` are real CSS classes, so they read the site's custom properties
 *   (`--surface`, `--foreground`, …) and follow the light/dark switch for free.
 * - `variables` are parsed by Clerk to derive hover and alpha shades, so they
 *   have to be literal colours. Those we pick per resolved theme instead — a
 *   `var(...)` here would come back as an unparseable colour.
 */

export type Palette = {
  colorPrimary: string;
  colorBackground: string;
  colorText: string;
  colorTextSecondary: string;
  colorTextOnPrimaryBackground: string;
  colorInputBackground: string;
  colorInputText: string;
  colorNeutral: string;
  colorBorder: string;
  colorRing: string;
};

// Mirrors the `:root` / `.dark` blocks in globals.css. `colorBackground` is the
// page background, not `--surface`: the card is transparent now, so every shade
// Clerk derives for hover and focus has to sit on what is actually behind it.
export const PALETTES: Record<"light" | "dark", Palette> = {
  light: {
    colorPrimary: "#0A0A0A",
    colorBackground: "#F4F2EE",
    colorText: "#0A0A0A",
    colorTextSecondary: "#6B6B6B",
    colorTextOnPrimaryBackground: "#F4F2EE",
    colorInputBackground: "#FFFFFF",
    colorInputText: "#0A0A0A",
    colorNeutral: "#0A0A0A",
    colorBorder: "#E8E6E0",
    colorRing: "#C0BEB8",
  },
  dark: {
    colorPrimary: "#F0EEE8",
    colorBackground: "#0A0A0A",
    colorText: "#F0EEE8",
    colorTextSecondary: "#888884",
    colorTextOnPrimaryBackground: "#0A0A0A",
    colorInputBackground: "#141414",
    colorInputText: "#F0EEE8",
    colorNeutral: "#F0EEE8",
    colorBorder: "#222220",
    colorRing: "#3A3A38",
  },
};

export const ELEMENTS = {
  // The card stops being a card: the column around it does the framing, so the
  // box gives up its own border, fill and shadow and just flows.
  //
  // The `!` suffix is Tailwind v4's important modifier, and here it is load
  // bearing rather than decoration. Clerk paints these boxes with emotion, which
  // injects into <head> after the app stylesheet, so a plain utility of equal
  // specificity loses. Colour and type classes happen to win anyway; fills and
  // frames do not. Only those are marked — everything else stays a plain class so
  // Clerk keeps its own internal rhythm.
  //
  // Clerk's horizontal padding is deliberately left alone. Zeroing it once put
  // the heading flush against `cardBox`, which carries a radius and
  // `overflow: hidden`, and the first glyph came out shaved. The wordmark and the
  // legal links are centred on the column instead, so they line up on the card's
  // centre and nothing has to sit on its edge.
  //
  // Phones (mockup v2 «Б · Вход») restyle the form with `max-md:` classes, and
  // every one of those carries `!`. Clerk's emotion rules are unlayered, so
  // they beat Tailwind's layered utilities whatever the specificity — type
  // included: on the stand the title measured Clerk's 18px, not `text-3xl`.
  // On a phone the card also drops its 40px side padding so the form runs the
  // column's full width; `overflow-visible` keeps a first glyph that now sits on
  // the box's edge from being shaved (see above).
  rootBox: "w-full",
  cardBox: "w-full max-w-none border-0! bg-transparent! shadow-none! max-md:overflow-visible! max-md:rounded-none!",
  card: "w-full border-0! bg-transparent! shadow-none! pt-0! max-md:px-0! max-md:pb-0! max-md:gap-6!",
  scrollBox: "bg-transparent! shadow-none!",

  // Clerk owns this heading on every step ("Sign in to GOO-Fashion", "Check
  // your email", …), so it is restyled rather than replaced — hiding it would
  // strip the only label the multi-factor and verification steps carry.
  header: "items-start text-left gap-2",
  // `tracking-[-0.015em]!` at every width: it is the value globals.css gives a
  // bare `text-3xl`, and naming any tracking class here switches that rule off.
  headerTitle:
    "text-3xl font-bold leading-tight tracking-[-0.015em]! text-[var(--foreground)] max-md:text-[26px]! max-md:font-semibold! max-md:leading-[1.2]!",
  headerSubtitle:
    "text-sm leading-relaxed text-[var(--foreground-muted)] max-md:text-[15px]! max-md:leading-[1.45]!",

  main: "max-md:gap-[18px]!",
  socialButtons: "gap-2",
  // "Continue with Google". Phones: a 50px pill on the surface (mockup v2).
  // Every width: the surface fill and an inset ring in `--auth-ring` (G2-106).
  // Both carry `!` — without it Clerk's own transparent fill and 7 % ring won on
  // the laptop, and in the dark theme the button read as loose text. The ring
  // is `--auth-ring`, set next to `--auth-border` on the page and the window:
  // the site's border in the light theme, `--foreground-subtle` in the dark one,
  // where `--border` (#222220 on #0A0A0A) is 1.3:1 and the button needs 3:1.
  // Not `--border` directly: Clerk declares its own `--border` on its buttons,
  // and inside them the site's token is shadowed.
  socialButtonsBlockButton:
    "h-11 rounded-xl border-0! bg-[var(--surface)]! shadow-[inset_0_0_0_1px_var(--auth-ring)]! hover:bg-[var(--surface)] transition-colors duration-200 max-md:h-[50px]! max-md:rounded-full!",
  socialButtonsBlockButtonText:
    "text-xs tracking-[0.14em] uppercase font-medium text-[var(--foreground)] max-md:text-[15px]! max-md:normal-case max-md:tracking-normal!",
  // Informational-chip recipe, taken to 10px: the scale's floor is 10, and the
  // 9px chips elsewhere in the code sit below it.
  lastAuthenticationStrategyBadge:
    "text-[10px] tracking-[0.16em] uppercase rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground-muted)] px-2 py-1 max-md:text-[11px]! max-md:normal-case max-md:tracking-normal!",

  dividerLine: "bg-[var(--border)]",
  dividerText:
    "text-[10px] tracking-[0.18em] uppercase font-medium text-[var(--foreground-subtle)] max-md:text-[13px]! max-md:normal-case max-md:tracking-normal! max-md:font-normal! max-md:text-[var(--foreground-muted)]!",

  form: "max-md:gap-3.5!",
  formFieldLabel:
    "text-[10px] uppercase tracking-[0.14em] text-[var(--foreground-muted)] mb-1.5 max-md:text-[13px]! max-md:normal-case max-md:tracking-normal! max-md:font-normal! max-md:text-[var(--foreground-muted)]!",
  // text-base below md is deliberate: 16px stops iOS zooming the page on focus.
  // It only takes with `!` (Clerk's 14px won before). Phones: a 50px field on
  // the page, framed by a ring that turns to the foreground on focus; `!` on the
  // radius and outline also beats the global `:focus-visible` (2px radius).
  // Dark theme, every width (G2-109): Clerk paints its own 7–11 % ring over the
  // field, and on #0A0A0A that frame all but vanished. The field gets the
  // Google button's ring instead — `--auth-ring`, `--foreground-subtle` here,
  // 3.9:1 — and the foreground on focus. `[.dark_&]` outranks the `max-md:`
  // ring, so phones take it too; the light theme keeps its frame untouched.
  formFieldInput:
    "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base md:text-[13px] text-[var(--foreground)] placeholder:text-[var(--foreground-subtle)] shadow-none outline-none focus:border-[var(--border-strong)] transition-colors max-md:h-[50px]! max-md:max-h-none! max-md:rounded-[14px]! max-md:px-3.5! max-md:py-0! max-md:text-base! max-md:bg-transparent! max-md:shadow-[inset_0_0_0_1px_var(--border-strong)]! max-md:focus:shadow-[inset_0_0_0_1px_var(--foreground)]! max-md:outline-none! [.dark_&]:border-0! [.dark_&]:shadow-[inset_0_0_0_1px_var(--auth-ring)]! [.dark_&]:focus:shadow-[inset_0_0_0_1px_var(--foreground)]!",
  // The eye in the password field: a 24px icon, its tap area taken to 32px by
  // an invisible `::after` (G2-106) so the field keeps its look. Clerk already
  // places the button absolutely, so the `::after` sits on it — no `relative`
  // here, that would drop the eye out of the field.
  formFieldInputShowPasswordButton:
    "text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors after:absolute after:-inset-1 after:content-['']",
  formFieldAction:
    "text-[11px] text-[var(--foreground-muted)] hover:text-[var(--foreground)] underline underline-offset-4 transition-colors",
  formButtonPrimary:
    "h-11 rounded-xl bg-[var(--foreground)] text-[var(--background)] shadow-none text-xs tracking-[0.14em] uppercase font-medium hover:opacity-80 transition-opacity duration-200 disabled:opacity-40 disabled:cursor-not-allowed max-md:h-[50px]! max-md:rounded-full! max-md:text-base! max-md:font-semibold! max-md:normal-case max-md:tracking-normal! max-md:shadow-none! max-md:after:bg-none!",
  // The ▸ after "Continue": phones show the bare word, as in the mockup.
  buttonArrowIcon: "max-md:hidden!",
  formResendCodeLink: "text-[var(--foreground)] underline underline-offset-4",

  otpCodeFieldInput:
    "rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]",

  identityPreview: "rounded-xl border border-[var(--border)] bg-[var(--surface)]",
  identityPreviewText: "text-[13px] text-[var(--foreground)]",
  identityPreviewEditButton:
    "text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors",

  alternativeMethodsBlockButton:
    "h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-none hover:border-[var(--foreground)] transition-colors duration-200 max-md:h-[50px]! max-md:rounded-full! max-md:border-0! max-md:bg-[var(--surface)]! max-md:shadow-[inset_0_0_0_1px_var(--auth-border)]!",
  alternativeMethodsBlockButtonText:
    "text-xs tracking-[0.14em] uppercase font-medium text-[var(--foreground)] max-md:text-[15px]! max-md:normal-case max-md:tracking-normal!",
  backLink:
    "text-[11px] tracking-[0.14em] uppercase text-[var(--foreground-muted)] hover:text-[var(--foreground)] transition-colors max-md:text-[14px]! max-md:normal-case max-md:tracking-normal!",

  // No status tokens exist in the system; these are the shapes the rest of the
  // site already uses for an error (report/page.tsx) and a success (admin).
  alert: "rounded-xl border border-red-500/25 bg-red-500/10",
  alertText: "text-[13px] text-red-400",
  formFieldErrorText: "text-[11px] text-red-400",
  formFieldSuccessText: "text-[11px] text-emerald-500",

  spinner: "text-[var(--foreground-muted)]",

  // The "Secured by Clerk" strip stays — it is required on the plan we are on.
  // Flattening its fill is enough to stop it reading as a detached grey bar. In
  // Clerk v6 the footer is a sibling of `card` inside `cardBox`, not a child, so
  // it has to be addressed on its own. `bg-none!` joins `bg-transparent!` here
  // because the strip survived a colour-only override on production — that only
  // clears `background-color`, and a gradient or image would sit through it.
  footer: "bg-transparent! bg-none! border-0! pt-6 shadow-none!",
  footerAction: "bg-transparent! bg-none!",
  footerActionText: "text-[13px] text-[var(--foreground-muted)]",
  // "Sign up" / "Sign in" under the form: 19px of text, a 35px tap area from
  // an invisible `::after` (G2-106).
  footerActionLink:
    "relative! text-[13px] text-[var(--foreground)] underline underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] max-md:underline! max-md:underline-offset-[3px]!",
  footerPages: "bg-transparent",
  footerPagesLink: "text-[10px] tracking-[0.14em] uppercase text-[var(--foreground-subtle)]",
} as const;

/**
 * The two border colours Clerk's buttons read (see `socialButtonsBlockButton`),
 * pinned outside Clerk so the site's tokens resolve: on the page wrapper
 * (`AuthForm`) and on the window's backdrop. `[.dark_&]` is the site's dark
 * theme — the `.dark` class on <html>.
 */
export const AUTH_VARS =
  "[--auth-border:var(--border)] [--auth-ring:var(--border)] [.dark_&]:[--auth-ring:var(--foreground-subtle)]";

// ── The sign-up window (G2-90) ───────────────────────────────────────────────

/** Why a guest is being asked to sign up. Each one is a single line in the window. */
export type SignUpReason = "save-piece" | "save-outfit" | "save-look" | "chat";

const REASON_LINES: Record<SignUpReason, Record<"en" | "uk", string>> = {
  "save-piece": { en: "Sign up to save this piece", uk: "Зареєструйтеся, щоб зберегти цю річ" },
  "save-outfit": { en: "Sign up to save this look", uk: "Зареєструйтеся, щоб зберегти цей образ" },
  "save-look": { en: "Sign up to save your look", uk: "Зареєструйтеся, щоб зберегти свій образ" },
  chat: { en: "Sign up to keep chatting", uk: "Зареєструйтеся, щоб продовжити розмову" },
};

export function signUpReasonLine(reason: SignUpReason, locale: string): string {
  return REASON_LINES[reason][locale === "uk" ? "uk" : "en"];
}

// What the window keeps from the page form: fields, buttons, links and the
// divider. The card, header and footer stay Clerk's own — in a window they are
// the frame, where on the page the column frames the form.
const MODAL_ELEMENT_KEYS = [
  "socialButtons",
  "socialButtonsBlockButton",
  "socialButtonsBlockButtonText",
  "lastAuthenticationStrategyBadge",
  "dividerLine",
  "dividerText",
  "formFieldLabel",
  "formFieldInput",
  "formFieldInputShowPasswordButton",
  "formFieldAction",
  "formButtonPrimary",
  "formResendCodeLink",
  "otpCodeFieldInput",
  "identityPreview",
  "identityPreviewText",
  "identityPreviewEditButton",
  "alternativeMethodsBlockButton",
  "alternativeMethodsBlockButtonText",
  "alert",
  "alertText",
  "formFieldErrorText",
  "formFieldSuccessText",
  "spinner",
  "footerActionText",
  "footerActionLink",
] as const satisfies readonly (keyof typeof ELEMENTS)[];

// The window's colours: the card is a panel (`--surface`), its fields sit on
// the page colour, like the site's other panels.
const MODAL_SURFACE: Record<"light" | "dark", Pick<Palette, "colorBackground" | "colorInputBackground">> = {
  light: { colorBackground: "#FFFFFF", colorInputBackground: "#F4F2EE" },
  dark: { colorBackground: "#141414", colorInputBackground: "#0A0A0A" },
};

/**
 * Theming for Clerk's sign-up and sign-in windows, so they follow the site's
 * theme instead of Clerk's white default. `--auth-border` is pinned on the
 * backdrop, which wraps the card: the window is portalled outside any page
 * wrapper that would set it.
 */
export function modalAppearance(theme: "light" | "dark") {
  const elements: Record<string, string> = {
    modalBackdrop: `bg-black/60 backdrop-blur-sm ${AUTH_VARS}`,
    cardBox: "rounded-2xl border border-[var(--border)]",
  };
  for (const key of MODAL_ELEMENT_KEYS) elements[key] = ELEMENTS[key];
  return {
    variables: {
      ...PALETTES[theme],
      ...MODAL_SURFACE[theme],
      fontFamily: "inherit",
      fontSize: "14px",
      borderRadius: "12px",
    },
    elements,
  };
}
