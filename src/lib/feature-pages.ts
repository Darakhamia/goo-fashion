import { IMAGE_MONTHLY_LIMITS, STYLIST_DAILY_LIMITS } from "@/lib/plans";
import { MAX_OUTFIT_ITEMS } from "@/lib/outfit-limits";
import { defineDict } from "@/lib/i18n/locale";

/*
 * The feature pages (G2-27, mockup «Страницы функций А», Давид 06.12):
 * /ai-stylist, /look-builder, /look-images. One page per thing GOO does, with
 * the text on the left and a live example on the right, so a search for
 * "AI stylist" or "outfit builder" lands on a page about exactly that.
 *
 * The copy lives here, not in the view: the server pages read the English
 * strings for the title, description and FAQ markup, the view reads the
 * visitor's language. Promise only what the code does — the limits come from
 * lib/plans, the piece count from lib/outfit-limits.
 */

export const FEATURE_IDS = ["ai-stylist", "look-builder", "look-images"] as const;
export type FeatureId = (typeof FEATURE_IDS)[number];

export const featurePath = (id: FeatureId): string => `/${id}`;

/** Title and description for search results. English, like every page's metadata. */
export const FEATURE_SEO: Record<FeatureId, { title: string; description: string; name: string }> = {
  "ai-stylist": {
    name: "AI stylist",
    title: "AI Stylist — Outfit Ideas From Real Stores",
    description:
      "Ask the GOO AI stylist what to wear. It answers with real pieces from many stores, keeps to your budget, colour and season, and links each one to buy.",
  },
  "look-builder": {
    name: "Outfit builder",
    title: "Outfit Builder — Put a Look Together Online",
    description: `Build an outfit from real pieces: outerwear, top, bottom, shoes and accessories, up to ${MAX_OUTFIT_ITEMS} in a look. See the total price, save it and share a link. Free.`,
  },
  "look-images": {
    name: "Outfit images",
    title: "AI Outfit Images — See the Look Before You Buy",
    description:
      "Turn a look you built into one picture: on a mannequin, as a flat lay or on your own photo. Made from the real pieces, so you see the outfit before you buy.",
  },
};

type Step = { title: string; text: string };
type Faq = { q: string; a: string };

interface FeatureCopy {
  kicker: string;
  title: string;
  lead: string;
  points: string[];
  cta: string;
  secondary: { label: string; href: string };
  stepsTitle: string;
  steps: Step[];
  faq: Faq[];
}

const paidStylist = (["basic", "pro", "premium"] as const)
  .map((p) => STYLIST_DAILY_LIMITS[p] ?? "unlimited")
  .join(" / ");
const paidImages = (["basic", "pro", "premium"] as const).map((p) => IMAGE_MONTHLY_LIMITS[p]).join(" / ");
const paidStylistUk = (["basic", "pro", "premium"] as const)
  .map((p) => STYLIST_DAILY_LIMITS[p] ?? "без ліміту")
  .join(" / ");

export const FEATURE_DICT = defineDict({
  en: {
    breadcrumbHome: "Home",
    example: "Live example",
    howItWorks: "How it works",
    questions: "Questions",
    goodToKnow: "Good to know",
    more: "More from GOO",
    moreTitle: "What else GOO can do",
    open: "Open",
    names: { "ai-stylist": "AI stylist", "look-builder": "Outfit builder", "look-images": "Outfit images" } as Record<FeatureId, string>,
    blurbs: {
      "ai-stylist": "Ask in your own words, get real pieces to buy.",
      "look-builder": "Put a look together from pieces of many stores.",
      "look-images": "See the whole look as one picture.",
    } as Record<FeatureId, string>,
    // Example panels
    stylistName: "GOO stylist",
    // The budget comes from the example look's own sum (G2-83), so the answer always keeps to it.
    stylistAsk: (budget?: number) => (budget ? `A whole look for an evening out, up to $${budget} for the lot?` : "A whole look for an evening out?"),
    stylistAnswer: (name: string, sum: number) => `Here is a look that works: ${name}, $${sum} for the lot. Each piece links to the store that sells it.`,
    stylistInput: "Ask your stylist…",
    builderTotal: "Total",
    builderFrom: (n: number, shown: number) => (n > shown ? `${shown} of ${n} pieces shown` : `${n} pieces`),
    slots: { outerwear: "Outerwear", top: "Top", bottom: "Bottom", shoes: "Shoes", accessories: "Accessory", accessories2: "Accessory" } as Record<string, string>,
    emptySlot: "Empty",
    imageMadeOf: (n: number) => `Drawn from ${n} real ${n === 1 ? "piece" : "pieces"}`,
    moreImages: "More images made on GOO",
    noExample: "Examples appear here as soon as the first looks are published.",
    pages: {
      "ai-stylist": {
        kicker: "AI stylist",
        title: "Ask what to wear. Get pieces you can buy.",
        lead: "Write the way you would to a friend: the occasion, the weather, your budget. The stylist answers with real pieces from the GOO catalog, and each one links to the store that sells it.",
        points: [
          "Only real pieces — nothing it suggests is made up",
          "Keeps to your budget, colour, season and occasion",
          `${STYLIST_DAILY_LIMITS.free} messages a day with a free account, ${paidStylist} on Basic, Pro and Premium`,
        ],
        cta: "Ask the stylist",
        secondary: { label: "See plans", href: "/plans" },
        stepsTitle: "Three steps to an outfit",
        steps: [
          { title: "Ask", text: "Open the stylist with the AI button at the top of any page and say what you need." },
          { title: "Pick", text: "It answers with a few pieces or a whole look. “Cheaper?” or “not black” — it reads the chat so far." },
          { title: "Buy", text: "Open a piece, compare its stores and buy it in the original shop. Or take the look to the builder." },
        ],
        faq: [
          { q: "Is the AI stylist free?", a: `Yes, with a free account: sign in and you get ${STYLIST_DAILY_LIMITS.free} messages a day without a plan. Basic, Pro and Premium give ${paidStylist} a day. The count starts again every day at 00:00 UTC.` },
          { q: "Where do the pieces come from?", a: "From the GOO catalog — clothes, shoes and bags from many stores. The stylist only suggests pieces that are in it, so every link opens a real product." },
          { q: "Does it remember our chat?", a: "If you are signed in, your chats are saved and you can open them again later. Without signing in, the chat lives only in this tab." },
          { q: "Which languages does it speak?", a: "It answers in the language you write in — English, Ukrainian and others." },
        ],
      },
      "look-builder": {
        kicker: "Outfit builder",
        title: "Put a look together from real pieces.",
        lead: `Pick outerwear, a top, a bottom, shoes and two accessories — up to ${MAX_OUTFIT_ITEMS} pieces from many stores in one look. You see the total at once, save the look and share it with a link.`,
        points: [
          "Pieces from many stores side by side",
          "The total price of the look as you build",
          "Free — save your looks and share a link",
        ],
        cta: "Open the builder",
        secondary: { label: "Browse looks", href: "/browse?view=outfits" },
        stepsTitle: "Three steps to a look",
        steps: [
          { title: "Choose", text: "Each slot shows pieces that fit it. Search, filter by brand, colour or price." },
          { title: "Swap", text: "Try another top or other shoes — the look and its total change straight away." },
          { title: "Keep", text: "Save the look to My looks, share a link anyone can open, or turn it into an image." },
        ],
        faq: [
          { q: "Is the builder free?", a: "Yes, for everyone. You do not even need an account to build a look; sign in to keep your looks on every device." },
          { q: "How many pieces can a look have?", a: `Up to ${MAX_OUTFIT_ITEMS}: outerwear, a top, a bottom, shoes and two accessories.` },
          { q: "Can I buy the whole look?", a: "Each piece links to the stores that sell it. You buy every piece in its own store — GOO shows where it is cheapest." },
          { q: "Can I share a look?", a: "Yes. Share gives a link that opens the look for anyone, even without an account." },
        ],
      },
      "look-images": {
        kicker: "Outfit images",
        title: "See the whole look before you buy.",
        lead: "GOO draws the look you built as one picture — on a mannequin, as a flat lay, or on your own photo. It is made from the photos of the real pieces, so what you see is what you would buy.",
        points: [
          "Three styles: mannequin, flat lay, your photo",
          "Made from the real pieces in your look",
          `${paidImages} images a month on Basic, Pro and Premium`,
        ],
        cta: "Build a look",
        secondary: { label: "See plans", href: "/plans" },
        stepsTitle: "Three steps to a picture",
        steps: [
          { title: "Build", text: "Put the look together in the builder from pieces you like." },
          { title: "Choose a style", text: "Mannequin, flat lay, or try it on — for that you add a photo of yourself." },
          { title: "Get the picture", text: "In about a minute the image is ready. Save it with the look or download it." },
        ],
        faq: [
          { q: "Which plan do I need?", a: `Outfit images come with a plan: ${IMAGE_MONTHLY_LIMITS.basic} a month on Basic, ${IMAGE_MONTHLY_LIMITS.pro} on Pro, ${IMAGE_MONTHLY_LIMITS.premium} on Premium.` },
          { q: "What happens when my images run out?", a: "New images wait until the 1st of next month. A higher plan raises the limit straight away." },
          { q: "What happens to my photo for try-on?", a: "It is used only to draw your picture. GOO does not save the photo itself." },
          { q: "Is the picture exact?", a: "It is drawn by AI from the pieces' photos, so small details can differ. The pieces themselves and their prices are real." },
        ],
      },
    } as Record<FeatureId, FeatureCopy>,
  },
  uk: {
    breadcrumbHome: "Головна",
    example: "Живий приклад",
    howItWorks: "Як це працює",
    questions: "Питання",
    goodToKnow: "Варто знати",
    more: "Ще в GOO",
    moreTitle: "Що ще вміє GOO",
    open: "Відкрити",
    names: { "ai-stylist": "AI-стиліст", "look-builder": "Конструктор образів", "look-images": "Картинки образів" } as Record<FeatureId, string>,
    blurbs: {
      "ai-stylist": "Питайте своїми словами — отримуйте речі, які можна купити.",
      "look-builder": "Зберіть образ із речей різних магазинів.",
      "look-images": "Побачте весь образ однією картинкою.",
    } as Record<FeatureId, string>,
    stylistName: "Стиліст GOO",
    stylistAsk: (budget?: number) => (budget ? `Повний образ на вечір, усе разом до $${budget}?` : "Повний образ на вечір?"),
    stylistAnswer: (name: string, sum: number) => `Ось образ, який підійде: ${name}, усе разом $${sum}. Кожна річ веде в магазин, де її продають.`,
    stylistInput: "Запитайте стиліста…",
    builderTotal: "Разом",
    builderFrom: (n: number, shown: number) => (n > shown ? `показано ${shown} з ${n} речей` : `речей: ${n}`),
    slots: { outerwear: "Верхній одяг", top: "Верх", bottom: "Низ", shoes: "Взуття", accessories: "Аксесуар", accessories2: "Аксесуар" } as Record<string, string>,
    emptySlot: "Порожньо",
    imageMadeOf: (n: number) => `Намальовано з речей: ${n}`,
    moreImages: "Ще картинки, зроблені на GOO",
    noExample: "Приклади з’являться тут, щойно опублікують перші образи.",
    pages: {
      "ai-stylist": {
        kicker: "AI-стиліст",
        title: "Спитайте, що вдягнути. Отримайте речі, які можна купити.",
        lead: "Пишіть, як другові: куди, яка погода, який бюджет. Стиліст відповідає справжніми речами з каталогу GOO, і кожна веде в магазин, де її продають.",
        points: [
          "Лише справжні речі — нічого вигаданого",
          "Тримається вашого бюджету, кольору, сезону й приводу",
          `${STYLIST_DAILY_LIMITS.free} повідомлень на день з безкоштовним акаунтом, ${paidStylistUk} на Basic, Pro і Premium`,
        ],
        cta: "Запитати стиліста",
        secondary: { label: "Тарифи", href: "/plans" },
        stepsTitle: "Три кроки до образу",
        steps: [
          { title: "Запитайте", text: "Відкрийте стиліста кнопкою AI вгорі будь-якої сторінки й скажіть, що потрібно." },
          { title: "Виберіть", text: "Він відповість кількома речами або цілим образом. «Дешевше?» чи «не чорне» — він пам’ятає розмову." },
          { title: "Купіть", text: "Відкрийте річ, порівняйте магазини й купіть в оригінальному. Або перенесіть образ у конструктор." },
        ],
        faq: [
          { q: "AI-стиліст безкоштовний?", a: `Так, з безкоштовним акаунтом: увійдіть, і без тарифу у вас ${STYLIST_DAILY_LIMITS.free} повідомлень на день. Basic, Pro і Premium дають ${paidStylistUk} на день. Лічильник оновлюється щодня о 00:00 UTC.` },
          { q: "Звідки речі?", a: "З каталогу GOO — одяг, взуття й сумки з багатьох магазинів. Стиліст радить лише те, що є в каталозі, тож кожне посилання веде на справжній товар." },
          { q: "Він пам’ятає нашу розмову?", a: "Якщо ви увійшли, чати зберігаються, і їх можна відкрити пізніше. Без входу чат живе лише в цій вкладці." },
          { q: "Якими мовами він говорить?", a: "Тією, якою пишете ви, — українською, англійською та іншими." },
        ],
      },
      "look-builder": {
        kicker: "Конструктор образів",
        title: "Зберіть образ зі справжніх речей.",
        lead: `Виберіть верхній одяг, верх, низ, взуття й два аксесуари — до ${MAX_OUTFIT_ITEMS} речей із різних магазинів в одному образі. Сума видна одразу, образ можна зберегти й поділитися посиланням.`,
        points: [
          "Речі з різних магазинів поруч",
          "Сума образу одразу, поки збираєте",
          "Безкоштовно — зберігайте образи й діліться посиланням",
        ],
        cta: "Відкрити конструктор",
        secondary: { label: "Дивитися образи", href: "/browse?view=outfits" },
        stepsTitle: "Три кроки до образу",
        steps: [
          { title: "Виберіть", text: "Для кожного місця — речі, що йому пасують. Пошук, фільтри за брендом, кольором і ціною." },
          { title: "Замініть", text: "Спробуйте інший верх чи інше взуття — образ і сума змінюються одразу." },
          { title: "Збережіть", text: "Збережіть образ у «Мої образи», поділіться посиланням або зробіть із нього картинку." },
        ],
        faq: [
          { q: "Конструктор безкоштовний?", a: "Так, для всіх. Щоб зібрати образ, акаунт не потрібен; увійдіть, щоб образи були на всіх пристроях." },
          { q: "Скільки речей може бути в образі?", a: `До ${MAX_OUTFIT_ITEMS}: верхній одяг, верх, низ, взуття й два аксесуари.` },
          { q: "Можна купити весь образ?", a: "Кожна річ веде в магазини, де її продають. Ви купуєте кожну річ у її магазині — GOO показує, де дешевше." },
          { q: "Можна поділитися образом?", a: "Так. «Поділитися» дає посилання, яке відкривається будь-кому, навіть без акаунта." },
        ],
      },
      "look-images": {
        kicker: "Картинки образів",
        title: "Побачте весь образ, перш ніж купити.",
        lead: "GOO малює зібраний образ однією картинкою — на манекені, розкладкою або на вашому фото. Картинка зроблена з фото справжніх речей, тож ви бачите те, що купите.",
        points: [
          "Три стилі: манекен, розкладка, ваше фото",
          "Зі справжніх речей вашого образу",
          `${paidImages} картинок на місяць на Basic, Pro і Premium`,
        ],
        cta: "Зібрати образ",
        secondary: { label: "Тарифи", href: "/plans" },
        stepsTitle: "Три кроки до картинки",
        steps: [
          { title: "Зберіть", text: "Зберіть образ у конструкторі з речей, які подобаються." },
          { title: "Виберіть стиль", text: "Манекен, розкладка або приміряти — для цього додайте своє фото." },
          { title: "Отримайте картинку", text: "Приблизно за хвилину картинка готова. Збережіть її з образом або завантажте." },
        ],
        faq: [
          { q: "Який тариф потрібен?", a: `Картинки образів — у тарифах: ${IMAGE_MONTHLY_LIMITS.basic} на місяць на Basic, ${IMAGE_MONTHLY_LIMITS.pro} на Pro, ${IMAGE_MONTHLY_LIMITS.premium} на Premium.` },
          { q: "Що буде, коли картинки скінчаться?", a: "Нові картинки — з 1-го числа наступного місяця. Вищий тариф підіймає ліміт одразу." },
          { q: "Що з моїм фото для примірки?", a: "Воно потрібне лише, щоб намалювати вашу картинку. Саме фото GOO не зберігає." },
          { q: "Картинка точна?", a: "Її малює AI з фото речей, тож дрібниці можуть відрізнятися. Самі речі й ціни — справжні." },
        ],
      },
    } as Record<FeatureId, FeatureCopy>,
  },
});
