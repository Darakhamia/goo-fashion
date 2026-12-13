// Checks the stylist's reply rules (G2-148), in plain Node, with recorded
// model answers — no model, no key, no network:
//
//   npm run stylist:reply-check
//
// Six questions (English and Ukrainian, with a budget and without) go through
// src/lib/server/stylist/reply.ts — the language rule, the price of each piece
// as its product page prints it, and the budget step — with the site's own
// price functions (src/lib/price.ts, currency.ts, shown-total.ts). The model
// is a list of recorded answers; the check counts how often it is asked.
// Then the chat route is read as text to make sure it still goes through
// those functions. Exits 1 if anything failed, after printing every result.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const r = await import(path.join(ROOT, "src/lib/server/stylist/reply.ts"));
const price = await import(path.join(ROOT, "src/lib/price.ts"));
const currency = await import(path.join(ROOT, "src/lib/currency.ts"));
const shown = await import(path.join(ROOT, "src/lib/shown-total.ts"));

let failed = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? ` — ${extra}` : ""}`);
  if (!ok) failed++;
};

// ── The catalogue: stored price_min (import-day dollars) and the stores ────
const RATES = { USD: 1, EUR: 0.92, UAH: 41.5 };
const LIB = {
  itemPrice: price.itemPrice,
  ratesToUsd: currency.ratesToUsd,
  applyFormat: currency.applyFormat,
  shownAmount: shown.shownAmount,
};
const priceRow = r.rowPricer(RATES, LIB);

const CATALOGUE = {
  hoodie: { name: "Vision Hoodie", brand: "Hoodrich", price_min: 179, currency: "USD", retailers: [{ price: 179, currency: "USD" }] },
  // Stored as $99.37; the store asks €85 → $92 today.
  cargo: { name: "Cargo Pants", brand: "Represent", price_min: 99.37, currency: "USD", retailers: [{ price: 85, currency: "EUR" }] },
  boots: { name: "Combat Boots", brand: "Dr. Martens", price_min: 92.11, currency: "USD", retailers: [{ price: 89, currency: "USD" }] },
  tee: { name: "Logo Tee", brand: "Stussy", price_min: 45, currency: "USD", retailers: [] },
  cap: { name: "Beanie", brand: "Carhartt WIP", price_min: 30, currency: "USD", retailers: [{ price: 30 }] },
  coat: { name: "Wool Coat", brand: "Arket", price_min: 4200, currency: "UAH", retailers: [{ price: 4200, currency: "UAH" }] },
  dunk: { name: "Dunk Low", brand: "Nike", price_min: 119, currency: "USD", retailers: [{ price: 115, currency: "USD" }, { price: 130, currency: "USD" }] },
  af1: { name: "Air Force 1", brand: "Nike", price_min: 140, currency: "USD", retailers: [{ price: 140, currency: "USD" }] },
};
const priceOf = (id) => (CATALOGUE[id] ? priceRow(CATALOGUE[id]) : 0);
const describe = (id) => ({ name: CATALOGUE[id].name, brand: CATALOGUE[id].brand });

// ── 1. Prices as the product page prints them ─────────────────────────────
check("store in euros: €85 → $92, not the stored $99.37", priceOf("cargo") === 92, `$${priceOf("cargo")}`);
check("cheapest store wins: Dunk Low $115, not the stored $119", priceOf("dunk") === 115, `$${priceOf("dunk")}`);
check("hryvnia store: ₴4200 → $101", priceOf("coat") === 101, `$${priceOf("coat")}`);
check("no store: the catalogue price", priceOf("tee") === 45);
check("no real price → 0", priceRow({ price_min: 0, currency: "USD", retailers: [] }) === 0);

// ── 2. Language: the interface decides ────────────────────────────────────
const lang = [
  ["що вдягнути на побачення взимку", "uk", "Ukrainian"],
  ["що вдягнути на побачення взимку", null, "Ukrainian"],
  ["щось схоже, але тепліше", null, "Ukrainian"],
  ["what to wear on a date", "uk", "Ukrainian"],
  ["что надеть на свидание зимой", "uk", "Ukrainian"],
  ["что надеть на свидание зимой", "en", "Russian"],
  ["покажи кросівки Nike до $120", "en", "Ukrainian"],
  ["black streetwear outfit under $300", "en", "English"],
  ["black streetwear outfit under $300", null, "English"],
  // Russian without ы/э/ъ/ё (review of #1214).
  ["подбери куртку до 300 долларов", null, "Russian"],
  ["покажи кроссовки", null, "Russian"],
  ["помоги найти пальто", null, "Russian"],
  ["покажи кросівки", null, "Ukrainian"],
  ["підбери куртку до 300 доларів", null, "Ukrainian"],
  ["подбери куртку до 300 долларов", "uk", "Ukrainian"],
];
for (const [text, locale, want] of lang) {
  const got = r.replyLanguage(text, r.siteLocale(locale));
  check(`«${text}» on ${locale ?? "no"} interface → ${want}`, got === want, got);
}
check("unknown locale is ignored", r.siteLocale("ru") === null && r.siteLocale("uk") === "uk");

// ── 3. Six questions with recorded model answers ──────────────────────────
const QUESTIONS = [
  {
    id: "q1", text: "what should I wear on a winter date?", locale: "en", budget: null,
    answers: [{ reply: "Hi! Go for the Wool Coat by Arket over a Logo Tee by Stussy.", ids: ["coat", "tee"] }],
    want: { language: "English", asks: 1, ids: ["coat", "tee"] },
  },
  {
    id: "q2", text: "black streetwear outfit under $300", locale: "en", budget: 300,
    answers: [
      { reply: "Vision Hoodie, Cargo Pants and Combat Boots. This combo stays within your budget.", ids: ["hoodie", "cargo", "boots"] },
      { reply: "Vision Hoodie with a Logo Tee and a Beanie keeps it dark and easy.", ids: ["hoodie", "tee", "cap"] },
    ],
    want: { language: "English", asks: 2, ids: ["hoodie", "tee", "cap"], within: true },
  },
  {
    id: "q3", text: "що вдягнути на побачення взимку", locale: "uk", budget: null,
    answers: [{ reply: "Вовняне пальто Arket і футболка Stussy — тепло й охайно.", ids: ["coat", "tee"] }],
    want: { language: "Ukrainian", asks: 1, ids: ["coat", "tee"] },
  },
  {
    id: "q4", text: "щось схоже, але тепліше", locale: "uk", budget: null,
    answers: [{ reply: "Додайте шапку Carhartt WIP до пальта.", ids: ["coat", "cap"] }],
    want: { language: "Ukrainian", asks: 1, ids: ["coat", "cap"] },
  },
  {
    id: "q5", text: "покажи кросівки Nike до $120", locale: "uk", budget: 120,
    answers: [
      { reply: "Dunk Low і Air Force 1 від Nike. Обидві пари вкладаються в бюджет.", ids: ["dunk", "af1"] },
      { reply: "Air Force 1 від Nike — класика. Вкладається в бюджет.", ids: ["af1"] },
    ],
    // The retry is cheaper ($140 < $255) but still over: kept, and told honestly.
    want: { language: "Ukrainian", asks: 2, ids: ["af1"], within: false, says: "Разом це $140 — більше за ваш бюджет $120." },
  },
  {
    id: "q6", text: "sneakers under $100", locale: "en", budget: 100,
    answers: [{ reply: "Combat Boots by Dr. Martens fit your budget.", ids: ["boots"] }],
    want: { language: "English", asks: 1, ids: ["boots"], within: true },
  },
];

for (const q of QUESTIONS) {
  const language = r.replyLanguage(q.text, r.siteLocale(q.locale));
  let asks = 1; // the first answer
  let answer = q.answers[0];
  if (q.budget !== null) {
    const settled = await r.keepWithinBudget(answer, {
      budgetUsd: q.budget,
      price: priceOf,
      describe,
      retry: async (note) => {
        asks++;
        if (!note.includes(`The budget is $${q.budget}`)) throw new Error("retry note without the budget");
        return q.answers[asks - 1] ?? null;
      },
      language,
    });
    answer = settled.answer;
  }
  const total = answer.ids.reduce((s, id) => s + priceOf(id), 0);
  const w = q.want;
  check(`${q.id} «${q.text}»: reply in ${w.language}`, language === w.language, language);
  check(`${q.id}: model asked ${w.asks}×, at most one extra`, asks === w.asks && asks <= 2, `${asks}×`);
  check(`${q.id}: suggests ${w.ids.join(", ")}`, JSON.stringify(answer.ids) === JSON.stringify(w.ids), answer.ids.join(", "));
  if (q.budget !== null) {
    check(`${q.id}: sum $${total} ${w.within ? "within" : "over"} $${q.budget}`, (total <= q.budget) === w.within);
    const claims = /budget|бюджет/i.test(answer.reply);
    if (w.within) check(`${q.id}: reply kept as written`, answer.reply === q.answers[asks - 1].reply);
    else {
      check(`${q.id}: no "within budget" claim left`, !/вкладає|within|fits/i.test(answer.reply), answer.reply);
      check(`${q.id}: says the real sum`, answer.reply.endsWith(w.says) && claims, answer.reply);
    }
  }
}

// A retry that fails or returns nothing keeps the first pick, told honestly.
{
  const first = { reply: "All three stay within your budget.", ids: ["hoodie", "cargo", "boots"] };
  let asks = 0;
  const settled = await r.keepWithinBudget(first, {
    budgetUsd: 300, price: priceOf, describe, language: "English",
    retry: async () => { asks++; throw new Error("model down"); },
  });
  check("retry fails: asked once, first pick kept", asks === 1 && settled.answer.ids.length === 3);
  check(
    "retry fails: honest sum instead of the claim",
    settled.answer.reply === "Together these come to $360, which is over your $300 budget.",
    settled.answer.reply,
  );
}

// Claims that contradict the honest sum are taken out (review of #1214).
{
  const over = { total: 360, budget: 300, over: true };
  const cases = [
    ["Hoodie, cargo and boots — all under $300!", "English"],
    ["Hoodie, cargo and boots. It fits your price range.", "English"],
    ["Hoodie, cargo and boots. The total is $299.", "English"],
    ["Hoodie, cargo and boots. Keeps you at 300 dollars.", "English"],
    ["Худі, карго й черевики. Усе вкладається в суму.", "Ukrainian"],
    ["Худі, карго й черевики — до $300.", "Ukrainian"],
    ["Худи, карго и ботинки. Итого $295 — в пределах.", "Russian"],
  ];
  for (const [text, language] of cases) {
    const out = r.honestReply(text, over, language);
    const rest = out.slice(0, out.length - (out.match(/(Together|Разом|Вместе).*$/)?.[0].length ?? 0));
    const clean = !/under|fits|price range|299|295|300|вкладає|до \$|в пределах/i.test(rest);
    check(`claim removed: «${text}»`, clean && /\$360/.test(out), out);
  }
  const kept = r.honestReply("The Vision Hoodie is $179 and works with black cargo. Boots by Dr. Martens finish it.", over, "English");
  check(
    "prices of single pieces and «Dr. Martens» stay",
    kept.startsWith("The Vision Hoodie is $179 and works with black cargo. Boots by Dr. Martens finish it."),
    kept,
  );
}

// ── 4. The route goes through these functions ─────────────────────────────
{
  const route = fs.readFileSync(path.join(ROOT, "src/app/api/stylist/chat/route.ts"), "utf8");
  check("route: language from replyLanguage + locale", /replyLanguage\(userMessage, siteLocale\(rawBody\.locale\)\)/.test(route));
  check("route: no Cyrillic-means-Russian detector left", !/function detectLanguage/.test(route));
  check("route: list prices from rowPricer", /rowPricer\(rates, PRICE_LIB\)/.test(route));
  check("route: budget through keepWithinBudget", /keepWithinBudget\(answer,/.test(route));
  check("route: the model is called in one place (ask)", (route.match(/chatCompletion\(/g) ?? []).length === 1);
}

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nall stylist reply checks passed");
