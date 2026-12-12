/**
 * Words of the stylist's four questions (G2-116): `StylistPersonalizationModal`,
 * opened from the profile and the stylist.
 *
 * The answers are stored in the account in English — goals as their English
 * text, lifestyle as its id, pronouns as "she/her" — and the stylist reads them
 * that way. The window and the profile only show them in the reader's language;
 * what is saved does not change with the language.
 */
import { defineDict } from "./locale";

/** Style goals, keyed by the English text that is saved. */
export const GOAL_UK: Record<string, string> = {
  "Look polished": "Виглядати охайно",
  "Express creativity": "Виражати себе",
  "Feel comfortable": "Почуватися зручно",
  "Stay on-trend": "Бути в тренді",
  "Be sustainable": "Обирати свідомо",
  "Look effortless": "Виглядати невимушено",
  "Make a statement": "Привертати увагу",
};

/** Lifestyle, keyed by its saved id: the label and the line under it. */
export const LIFESTYLE_UK: Record<string, string> = {
  casual: "Переважно повсякденний",
  mixed: "Повсякденний і діловий",
  professional: "Переважно діловий",
  active: "Активний / спортивний",
  creative: "Творче середовище",
};
const LIFESTYLE_DESC_UK: Record<string, string> = {
  casual: "Вихідні, невимушені зустрічі",
  mixed: "Різне протягом тижня",
  professional: "Гардероб передусім для офісу",
  active: "Рух — частина дня",
  creative: "Мистецтво, мода, дизайн",
};

/** Pronouns, keyed by the saved value. */
export const PRONOUNS_UK: Record<string, string> = {
  "she/her": "вона",
  "he/him": "він",
  "they/them": "вони",
  Skip: "Пропустити",
};

export const PERSONALIZATION = defineDict({
  en: {
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    titles: [
      "What should we call you?",
      "What are your style goals?",
      "What should GOO never suggest?",
      "What's your typical lifestyle?",
      "You're all set.",
    ],
    close: "Close",
    nameLabel: "Name or nickname",
    namePlaceholder: "Your name or nickname",
    pronounsLabel: "Pronouns",
    goalsHint: "Select everything that matters to you.",
    limitsHint: "Be as specific as you like. GOO will never suggest these.",
    limitsPlaceholder: "e.g. no animal prints, nothing too revealing, avoid fast fashion brands...",
    optional: "Optional — skip if nothing applies.",
    doneText: "GOO's AI stylist is personalized to you. These preferences are applied to every recommendation.",
    nameRow: "Name:",
    goalsRow: "Goals:",
    lifestyleRow: "Lifestyle:",
    cancel: "Cancel",
    back: "← Back",
    next: "Next →",
    saving: "Saving...",
    save: "Save & finish",
    goal: (goal: string) => goal,
    lifestyle: (_id: string, label: string) => label,
    lifestyleDesc: (_id: string, desc: string) => desc,
    pronouns: (p: string) => p,
  },
  uk: {
    stepOf: (step: number, total: number) => `Крок ${step} з ${total}`,
    titles: [
      "Як до вас звертатися?",
      "Які ваші цілі в стилі?",
      "Чого GOO ніколи не має пропонувати?",
      "Який у вас спосіб життя?",
      "Усе готово.",
    ],
    close: "Закрити",
    nameLabel: "Ім’я або нікнейм",
    namePlaceholder: "Ваше ім’я або нікнейм",
    pronounsLabel: "Займенники",
    goalsHint: "Оберіть усе, що для вас важливо.",
    limitsHint: "Пишіть так докладно, як хочете. GOO ніколи цього не запропонує.",
    limitsPlaceholder: "напр.: без тваринних принтів, нічого надто відвертого, без брендів швидкої моди...",
    optional: "Необов’язково — пропустіть, якщо нічого такого немає.",
    doneText: "AI-стиліст GOO налаштований під вас. Ці побажання враховуються в кожній пораді.",
    nameRow: "Ім’я:",
    goalsRow: "Цілі:",
    lifestyleRow: "Спосіб життя:",
    cancel: "Скасувати",
    back: "← Назад",
    next: "Далі →",
    saving: "Зберігаємо...",
    save: "Зберегти й завершити",
    goal: (goal: string) => GOAL_UK[goal] ?? goal,
    lifestyle: (id: string, label: string) => LIFESTYLE_UK[id] ?? label,
    lifestyleDesc: (id: string, desc: string) => LIFESTYLE_DESC_UK[id] ?? desc,
    pronouns: (p: string) => PRONOUNS_UK[p] ?? p,
  },
});
