/**
 * Clerk's forms in Ukrainian (G2-106): Clerk's own `ukUA` pack with the gaps
 * filled. The pack leaves some strings empty — the field hints, a few errors —
 * and Clerk shows English for those. Only what our sign-in and sign-up can show
 * is filled: email, password, name, Google.
 *
 * Loaded as its own chunk by `clerk-localization.ts`, only for a visitor who
 * has Ukrainian on.
 */

import { ukUA } from "@clerk/localizations/uk-UA";
import type { LocalizationResource } from "@clerk/types";

const FILLED = {
  // The pack's «Продовжити за допомогою Google» does not fit the 44px button on
  // a laptop in capitals; this is the same thing, shorter.
  socialButtonsBlockButton: "Продовжити з {{provider|titleize}}",
  formFieldInputPlaceholder__emailAddress: "Введіть свою пошту",
  formFieldInputPlaceholder__emailAddress_username: "Пошта або ім'я користувача",
  formFieldInputPlaceholder__firstName: "Ім'я",
  formFieldInputPlaceholder__lastName: "Прізвище",
  formFieldInputPlaceholder__password: "Введіть пароль",
  formFieldInputPlaceholder__phoneNumber: "Введіть номер телефону",
  formFieldInputPlaceholder__username: "Ім'я користувача",
  formFieldInputPlaceholder__backupCode: "Введіть резервний код",
  formFieldInput__emailAddress_format: "Приклад: name@example.com",
  signIn: {
    passwordPwned: { title: "Пароль скомпрометовано" },
    passwordCompromised: { title: "Пароль скомпрометовано" },
    passwordUntrusted: { title: "Пароль ненадійний" },
  },
  unstable__errors: {
    form_password_incorrect: "Неправильний пароль. Спробуйте ще раз.",
    form_password_length_too_short: "Пароль закороткий: потрібно щонайменше 8 символів.",
    form_password_pwned__sign_in:
      "Цей пароль знайдено у витоку даних, ним не можна користуватися. Скиньте пароль.",
    form_password_untrusted__sign_in:
      "Схоже, цей пароль скомпрометовано, і ним більше не можна користуватися. Увійдіть іншим способом.",
    form_identifier_exists__email_address: "Ця пошта вже зайнята. Спробуйте іншу або увійдіть.",
    form_param_format_invalid: "Неправильний формат.",
    form_param_nil: "Заповніть це поле.",
    form_param_value_invalid: "Неправильне значення.",
  },
};

export const clerkUk: LocalizationResource = {
  ...ukUA,
  ...FILLED,
  signIn: {
    ...ukUA.signIn,
    passwordPwned: { ...ukUA.signIn?.passwordPwned, ...FILLED.signIn.passwordPwned },
    passwordCompromised: { ...ukUA.signIn?.passwordCompromised, ...FILLED.signIn.passwordCompromised },
    passwordUntrusted: { ...ukUA.signIn?.passwordUntrusted, ...FILLED.signIn.passwordUntrusted },
  },
  unstable__errors: { ...ukUA.unstable__errors, ...FILLED.unstable__errors },
} as LocalizationResource;
