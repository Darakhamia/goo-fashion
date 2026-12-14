/**
 * What the stylist's reply is written in, what each piece costs in it, and
 * whether the pieces it suggests stay within the shopper's budget (G2-148).
 *
 * Language. The site has two interface languages, English and Ukrainian
 * (`docs/wiki/i18n.md`). The reply follows the interface: uk → Ukrainian,
 * en → English. One exception: on the English interface a question written in
 * Cyrillic is answered in the language it was written in — Russian or
 * Ukrainian — since the shopper plainly reads it better than English. The
 * drawer sends its interface language as `locale`; a request without one (a
 * tab opened before the drawer sent it) is judged by the question alone, and
 * Cyrillic that could be either language goes to Ukrainian, the site's own.
 * Before this every Cyrillic letter read as Russian, so a Ukrainian question
 * on the Ukrainian site got «Здравствуйте! Для зимнего вечера…».
 *
 * Prices. Each piece is priced the way its product page prints it in dollars:
 * `itemPrice` (the cheapest store, in that store's currency) converted with
 * the site's rates and rounded as printed. The route hands in `price` already
 * bound to those rates, so this file stays free of the network and of the
 * "@/" alias: `scripts/stylist-reply-check.mjs` loads it in plain Node.
 *
 * Budget. The prompt asks the model to keep the sum within the budget, and the
 * model does not always add up: "under $300" came back as $179 + $99 + $92 =
 * $370 "within your budget". The route adds the suggested pieces with
 * `budgetCheck`, asks the model once more when the sum is over, and if the
 * second answer is over too, `honestReply` drops the sentences that claim the
 * budget and says the real sum instead.
 */

export type ReplyLanguage = "English" | "Ukrainian" | "Russian";
export type SiteLocale = "en" | "uk";

/** The interface language a request names, or null for none / anything else. */
export function siteLocale(raw: unknown): SiteLocale | null {
  return raw === "en" || raw === "uk" ? raw : null;
}

// Letters only one of the two languages has.
const UK_LETTERS = /[іїєґІЇЄҐ]/;
const RU_LETTERS = /[ыэъёЫЭЪЁ]/;
// Common words that tell the two apart when the letters above are missing:
// «що вдягнути на побачення взимку» has none of іїєґ.
const UK_WORDS = new Set([
  "що", "щось", "як", "мені", "мене", "тобі", "або", "але", "це", "ця", "цей",
  "вдягнути", "одягнути", "одяг", "побачення", "взимку", "влітку", "восени", "навесні",
  "шукаю", "потрібно", "треба", "дуже", "чоловіка", "жінки", "дівчини", "хлопця", "й",
]);
const RU_WORDS = new Set([
  "что", "чтобы", "как", "мне", "меня", "тебе", "или", "но", "это", "эта", "этот",
  "надеть", "одежда", "свидание", "зимой", "летом", "осенью", "весной", "ищу", "нужно",
  "надо", "очень", "мужчины", "женщины", "девушки", "парня", "собери", "и",
  "подбери", "подобрать", "посоветуй", "кроссовки", "кроссовок", "платье", "брюки",
  "сколько", "какой", "какие", "хочется", "вечеринку", "работу", "работы", "лучше",
  "доллар", "доллара", "долларов", "рублей", "гривен", "теплее", "дешевле", "похожее",
  "найти", "идти", "помоги", "одеться",
]);
// Russian word endings Ukrainian writes otherwise: «долларов» / «доларів»,
// «тёплое» is caught by ё, «какое» / «яке».
const RU_ENDING = /^[а-я]{2,}(ов|ев|ое|ее|ые|ие|ый)$/;
const UK_ENDING = /^[а-яіїєґ']{2,}(ів|їв|ти|ння)$/;

/** "Ukrainian", "Russian" or null for text that is not Cyrillic or could be either. */
export function cyrillicLanguage(text: string): "Ukrainian" | "Russian" | "either" | null {
  if (!/[Ѐ-ӿ]/.test(text)) return null;
  const uk = UK_LETTERS.test(text);
  const ru = RU_LETTERS.test(text);
  if (uk && !ru) return "Ukrainian";
  if (ru && !uk) return "Russian";
  let ukWords = 0;
  let ruWords = 0;
  for (const w of text.toLowerCase().split(/[^\p{L}']+/u)) {
    if (UK_WORDS.has(w) || UK_ENDING.test(w)) ukWords++;
    if (RU_WORDS.has(w) || RU_ENDING.test(w)) ruWords++;
  }
  if (ukWords > ruWords) return "Ukrainian";
  if (ruWords > ukWords) return "Russian";
  return "either";
}

/** The language the reply is written in, by the interface and the question. */
export function replyLanguage(text: string, locale: SiteLocale | null): ReplyLanguage {
  if (locale === "uk") return "Ukrainian";
  const cyr = cyrillicLanguage(text);
  if (cyr === "Ukrainian" || cyr === "Russian") return cyr;
  if (cyr === "either") return locale === "en" ? "Russian" : "Ukrainian";
  return "English";
}

/** Whole dollars a piece reads on its product page; 0 is no price. */
export type PriceOf = (id: string) => number;

/** The fields a piece's price is read from, as the products table stores them. */
export interface PriceRow {
  price_min: number;
  currency?: string | null;
  retailers?: { price: number; currency?: string }[] | null;
}

/**
 * The site's own price functions, handed in by the route (`@/lib/price`,
 * `@/lib/currency`, `@/lib/shown-total`) so this file needs no "@/" import
 * and the check can pass the very same ones.
 */
export interface PriceLib {
  itemPrice: (
    item: { priceMin: number; currency?: string; retailers?: { price: number; currency?: string }[] },
    toUsd?: (amount: number, currency: string) => number | null,
  ) => { amount: number; currency: string };
  ratesToUsd: (rates: Record<string, number>) => (amount: number, currency: string) => number | null;
  applyFormat: (amount: number, currency: "USD", rates: Record<string, number>, sourceCurrency?: string) => string;
  shownAmount: (text: string) => number;
}

/**
 * Whole dollars a piece reads on its product page: `itemPrice` — the cheapest
 * store, in that store's currency — printed in dollars with the site's rates,
 * then read back as printed. 0 is no price.
 */
export function rowPricer(rates: Record<string, number>, lib: PriceLib): (row: PriceRow) => number {
  const toUsd = lib.ratesToUsd(rates);
  return (row) => {
    const offer = lib.itemPrice(
      {
        priceMin: Number(row.price_min) || 0,
        currency: row.currency ?? "USD",
        retailers: Array.isArray(row.retailers) ? row.retailers : [],
      },
      toUsd,
    );
    return offer.amount > 0 ? lib.shownAmount(lib.applyFormat(offer.amount, "USD", rates, offer.currency)) : 0;
  };
}

export interface BudgetCheck {
  /** The suggested pieces' printed dollar prices added up. */
  total: number;
  budget: number;
  over: boolean;
}

/** The sum of the suggested pieces against the budget, both in whole dollars. */
export function budgetCheck(ids: string[], price: PriceOf, budgetUsd: number): BudgetCheck {
  const total = ids.reduce((sum, id) => sum + Math.max(0, price(id) || 0), 0);
  return { total, budget: budgetUsd, over: total > budgetUsd };
}

/**
 * The extra lines of the second request, when the first pick was over budget:
 * what it cost and what it may cost. In English, like the rest of the prompt.
 */
export function budgetRetryNote(check: BudgetCheck, picked: { name: string; brand: string; usd: number }[]): string {
  const lines = picked.map((p) => `  "${p.name}" by ${p.brand} — $${p.usd}`);
  return [
    "BUDGET CHECK — your previous pick was rejected:",
    ...lines,
    `  Sum: $${check.total}. The budget is $${check.budget}.`,
    `Pick again so the SUM of the prices in the list is at most $${check.budget}: fewer pieces or cheaper ones. Add the prices up before you answer. Never say the pieces fit the budget unless their sum does.`,
  ].join("\n");
}

/**
 * A sentence that claims the pieces fit: names the budget, says "under",
 * "within", "fits", "price range", «до $…», «вкладається», «в пределах».
 */
const FIT_CLAIM =
  /budget|бюджет|\bunder\b|\bwithin\b|\bfits?\b|price range|\bbelow\b|less than|no more than|\bдо\s*[$₴€]?\s*\d|вклада|уклада|вмеща|умеща|в пределах|в межах|не дорожч|не дороже|дешевле \$|дешевше \$/i;
/** A sentence that states a sum: "The total is $299", «Разом $310», «Итого…». */
const TOTAL_WORDS = /total|together|altogether|in all|for the lot|\bsum\b|разом|загалом|усього|всього|итого|вместе|в сумме|сума|сумма/i;

/** The amounts a sentence writes: "$1,299", "299 $", "₴4 200" → 1299, 299, 4200. */
function amountsIn(sentence: string): number[] {
  const out: number[] = [];
  for (const m of sentence.matchAll(/\d[\d,\s]*(?:\.\d+)?/g)) {
    const n = Number(m[0].replace(/[,\s]/g, ""));
    if (Number.isFinite(n)) out.push(Math.round(n));
  }
  return out;
}

/**
 * Whether a sentence is taken out of a reply that is over budget: it claims
 * the pieces fit, writes the budget's figure, or states a total that is not
 * the one the server counted.
 */
function contradicts(sentence: string, check: BudgetCheck): boolean {
  if (FIT_CLAIM.test(sentence)) return true;
  const amounts = amountsIn(sentence);
  if (amounts.includes(check.budget)) return true;
  return TOTAL_WORDS.test(sentence) && amounts.some((n) => n !== check.total);
}

const OVER_TEXT: Record<ReplyLanguage, (total: number, budget: number) => string> = {
  English: (t, b) => `Together these come to $${t}, which is over your $${b} budget.`,
  Ukrainian: (t, b) => `Разом це $${t} — більше за ваш бюджет $${b}.`,
  Russian: (t, b) => `Вместе это $${t} — больше вашего бюджета $${b}.`,
};

/**
 * The reply with any sentence about the budget taken out and the real sum
 * said instead. Only for a pick that is over budget.
 */
export function honestReply(reply: string, check: BudgetCheck, language: ReplyLanguage): string {
  // Sentences end at . ! ? … before a space or the end ("$99.37" stays whole).
  const sentences = reply.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const kept = sentences.filter((s) => !contradicts(s, check)).join(" ").trim();
  return `${kept}${kept ? " " : ""}${OVER_TEXT[language](check.total, check.budget)}`;
}

/** What the reply says when the model returns nothing. */
export const FALLBACK_REPLY: Record<ReplyLanguage, string> = {
  English: "How can I help with your style? Tell me what you're looking for.",
  Ukrainian: "Чим допомогти зі стилем? Опишіть, що шукаєте.",
  Russian: "Чем могу помочь со стилем? Опиши, что ищешь.",
};

/** What the budget step needs of an answer: its text and the ids it suggests. */
export interface PickedAnswer {
  reply: string;
  ids: string[];
}

/**
 * The answer the shopper gets when a budget is set. Within budget → the
 * answer as is. Over → one more request (`retry`, given the note to add to
 * the prompt); the cheaper of the two picks is kept, and if that one is over
 * too, its reply says the real sum (`honestReply`). Never more than one extra
 * request.
 */
export async function keepWithinBudget<A extends PickedAnswer>(
  first: A,
  opts: {
    budgetUsd: number;
    price: PriceOf;
    describe: (id: string) => { name: string; brand: string };
    retry: (note: string) => Promise<A | null>;
    language: ReplyLanguage;
  },
): Promise<{ answer: A; checks: BudgetCheck[] }> {
  if (first.ids.length === 0) return { answer: first, checks: [] };
  let answer = first;
  let check = budgetCheck(first.ids, opts.price, opts.budgetUsd);
  const checks = [check];
  if (!check.over) return { answer, checks };

  const picked = first.ids.map((id) => ({ ...opts.describe(id), usd: opts.price(id) }));
  let second: A | null = null;
  try {
    second = await opts.retry(budgetRetryNote(check, picked));
  } catch {
    second = null;
  }
  if (second && second.reply.trim() && second.ids.length > 0) {
    const secondCheck = budgetCheck(second.ids, opts.price, opts.budgetUsd);
    checks.push(secondCheck);
    if (secondCheck.total <= check.total) {
      answer = second;
      check = secondCheck;
    }
  }
  if (check.over) answer = { ...answer, reply: honestReply(answer.reply, check, opts.language) };
  return { answer, checks };
}
