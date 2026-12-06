import { en, type Key, type Message } from "./en";
import { ru } from "./ru";

/*
 * The dictionary lookup itself, without React: useT() in index.ts binds it to
 * the chosen language. Kept apart so scripts/i18n-check.mjs can load and test
 * it in plain Node (G2-61).
 */

export type Lang = "en" | "ru";
export type Vars = Record<string, string | number>;
export type T = (key: Key, vars?: Vars) => string;

export const LANGS: { code: Lang; name: string }[] = [
  { code: "en", name: "English" },
  { code: "ru", name: "Русский" },
];

/** BCP 47 locale for dates and numbers in the chosen language (GS4-6). */
export const LOCALE: Record<Lang, string> = { en: "en-US", ru: "ru-RU" };

const DICTS: Record<Lang, Partial<Record<Key, Message>>> = { en, ru };

const pluralRules: Partial<Record<Lang, Intl.PluralRules>> = {};

/**
 * The message for `key` in `lang`, English when Russian has none yet. A key
 * neither dictionary has — one built from data, like `act.${action}` for an
 * Activity entry — comes back as the key itself instead of throwing: one
 * unknown value must not take the whole screen down (G2-61).
 */
export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const message = DICTS[lang][key] ?? en[key];
  if (message === undefined) return key;
  let text: string;
  if (typeof message === "string") {
    text = message;
  } else {
    const rules = (pluralRules[lang] ??= new Intl.PluralRules(LOCALE[lang]));
    const form = rules.select(Number(vars?.count ?? 0)) as keyof typeof message;
    text = message[form] ?? message.other;
  }
  if (!vars) return text;
  // A number reads in the language's grouping: "1,224 products" / "1 224 товара".
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    if (!(name in vars)) return whole;
    const value = vars[name];
    return typeof value === "number" ? value.toLocaleString(LOCALE[lang]) : String(value);
  });
}

/**
 * An Activity log action as a person reads it: its `act.*` label, or the
 * action as stored when the dictionary has none (an old action, or one
 * written by hand into the log).
 */
export function actionLabel(action: string, t: T): string {
  const key = `act.${action}`;
  return Object.prototype.hasOwnProperty.call(en, key) ? t(key as Key) : action;
}
