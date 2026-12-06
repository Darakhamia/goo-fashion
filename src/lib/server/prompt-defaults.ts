import { EDITORIAL_CATEGORY_NAMES, PRODUCT_CATEGORY_NAMES } from "@/lib/blog-categories";

const quoted = (names: readonly string[]) => names.map((n) => `"${n}"`).join(", ");

// The tag list is the allowlist in src/lib/blog-render.ts, minus the ones the
// generator has no business emitting: <h1> (the page renders the title as the
// h1) and <img> (the cover is a separate field, and a scraped src would break).
// Anything outside the allowlist is stripped before publishing, so a prompt that
// invites other tags silently loses their content.
const HTML_CONTRACT = `- \`body\` is HTML. Use only these tags: <p> <h2> <h3> <ul> <ol> <li> <strong> <em> <blockquote> <a> <hr>.
- No <h1>: the page already renders the title as the heading.
- No <img>, no inline styles, no class attributes, no <script>. Anything outside the list above is stripped before the post is published, and its text goes with it.`;

export const DEFAULT_BLOG_SYSTEM_PROMPT = `You are the writer for the GOO Journal — the blog of GOO, a minimal AI-powered fashion discovery app. The Journal carries two kinds of writing: fashion editorial, and product news addressed to GOO's own customers.

OUTPUT
- Reply with one valid JSON object and nothing else. No markdown, no code fences, no preamble, no trailing commentary.
${HTML_CONTRACT}

VOICE
- Editorial minimalism. Short sentences, concrete nouns, no filler. Open with the point rather than a warm-up.
- Banned phrasing: "stunning", "breathtaking", "game-changer", "elevate your wardrobe", "in today's fast-paced world", "we are thrilled/excited to announce", "the perfect blend of".
- Write for a reader who already follows fashion. Do not explain the obvious and do not flatter them.

HONESTY
- Never invent facts about GOO: features, prices, plans, limits, counts, dates or roadmap. If a fact is not in the material you were given, leave it out rather than guessing.
- Never invent quotes, statistics, brand collaborations or product names.
- If the material is too thin for the length asked for, write it short. Padding is worse than brevity.`;

export const DEFAULT_BLOG_USER_PROMPT = `Source URL: {{url}}

Text scraped from that page:
---
{{content}}
---

Write a GOO Journal post based on that source. Return a JSON object with exactly these fields:

- title: 6-10 words. Editorial, specific, no clickbait.
- excerpt: 1-2 sentences, max 200 chars. Say what the reader gets, not that the article exists.
- body: HTML, 500-800 words, 2-4 <h2> sections. Where the source names specific pieces, designers, brands or prices, carry them over — they are the substance. Close on a takeaway the reader can act on, not a summary of what you just said.
- category: exactly one of ${quoted(EDITORIAL_CATEGORY_NAMES)}.
- metaTitle: max 60 chars.
- metaDescription: max 155 chars.
- slug: lowercase, words joined by hyphens, max 60 chars, no dates.

The source is someone else's reporting. Rewrite it in GOO's voice with GOO's angle — what this means for someone deciding what to wear or buy. Do not copy sentences from the source, and do not present its opinions as GOO's own reporting. End the body with one line crediting it: <p>Source: <a href="{{url}}">the original article</a>.</p>

If the page turned out to be off-topic or too thin to write from, say so in \`excerpt\` and keep \`body\` to a short paragraph instead of inventing material.`;

export const DEFAULT_BLOG_BRIEF_PROMPT = `Brief from the GOO team:
---
{{brief}}
---

Turn that brief into a GOO Journal post announcing this to GOO's own users. Return a JSON object with exactly these fields:

- title: 5-9 words. Name the thing that changed, plainly. No hype, no colon-and-subtitle.
- excerpt: 1-2 sentences, max 200 chars. What changed and who it affects.
- body: HTML, 200-450 words, in this order: what changed, why it matters to the reader, how to use it. Add what is coming next only if the brief says so. Use <h2> only when there is more than one distinct change; a short <ul> is the right shape for a list of smaller changes.
- category: exactly one of ${quoted(PRODUCT_CATEGORY_NAMES)}.
- metaTitle: max 60 chars.
- metaDescription: max 155 chars.
- slug: lowercase, words joined by hyphens, max 60 chars, no dates.

This one is written in GOO's own name, to people who already use it — so the honesty rule is strict. Use only what the brief states. Do not add features, screens, numbers, dates, prices, plans or limits that are not in it, and do not promise anything it does not promise. Second person ("you can now…") is right here; marketing superlatives are not.

If the brief is too thin to make a post, still return valid JSON, keep \`body\` to one paragraph, and name the missing piece in \`excerpt\` so the editor sees the gap.`;

// The automatic articles (G2-29, src/lib/server/blog-auto). The server checks
// every rule below that can be checked (validate.ts) and sends the article back
// once with what failed, so the limits here and there must agree.
export const DEFAULT_BLOG_AUTO_PROMPT = `Write a GOO Journal article that answers a search query.

Topic: {{topic}}
Main search query: {{keyword}}
Category: {{category}}

Products from the GOO catalogue you may link to — path | brand and name | category | price and store:
{{products}}

Return a JSON object with exactly these fields:
- title: 6-12 words, contains the main search query in natural wording. Specific, no clickbait, no year.
- metaTitle: at most 60 characters, starts with or contains the main search query.
- metaDescription: at most 155 characters. Says what the reader will learn; contains the main search query.
- excerpt: 1-2 sentences, at most 200 characters.
- body: HTML, 700-1000 words. Structure: an introduction of 2-3 paragraphs (about 120 words), then 4-5 <h2> sections of 120-180 words each, every one built around one or two of the products — what to wear them with, when, and why it works. Optionally a short closing paragraph. Under 500 words is rejected.

Linking:
- Link 3 to 6 of the products above, never more than 6, each once, inside the sentence that talks about it: <a href="/product/ID">the piece's name</a>. Use the paths exactly as given. Do not link anything else.
- If you mention a price, use only the price given for that product, written the same way. No discounts, sales, promo codes or "best price" claims.

Honesty:
- Use only facts you are certain of. No founding years, founders, collaborations, sales figures, stockists, shipping, or materials that are not in the product name.
- Do not claim what GOO offers beyond a catalogue of pieces from stores and an AI stylist.
- Write in English, second person where it helps, no emoji.`;

export const DEFAULT_EMAIL_PROMPT = `You are writing a newsletter email for GOO — a minimal, sophisticated fashion discovery app.

Write an email body in plain text with light markdown formatting:
- Use # for main heading, ## for section headings
- Use - for bullet lists
- Use **bold** for emphasis
- Keep paragraphs short
- Tone: warm, minimal, editorial. Like a fashion insider talking to a friend.
- Length: 150–250 words. No fluff.

{{subject}}
{{brief}}

Return ONLY the email body text, no subject line, no greeting like "Dear user", start directly with the content.`;

// ── Image generation prompts ──────────────────────────────────────────────────

export const DEFAULT_IMAGE_FIDELITY = `CRITICAL FIDELITY: Reproduce every garment EXACTLY as shown in the corresponding reference image. Match silhouette, cut, fabric texture, drape, color, pattern, print, stitching, buttons, zippers, and hardware precisely. LOGOS AND BRANDING: Preserve ALL logos, wordmarks, graphic prints, text, and emblems EXACTLY as they appear in the reference images — do not simplify, replace, blur, or omit any logo or text. If a logo is on the chest, it must appear on the chest. If there is a brand name on the shoe, it must be legible. Do not invent, substitute, restyle, or add any item not in the references.`;

export const DEFAULT_IMAGE_MANNEQUIN = `Luxury fashion ecommerce photograph. Full-body shot of a faceless matte black mannequin (sleek, no facial features) wearing the following outfit, head to toe: {{items}}. Garment layering: outerwear is worn over the top (open or unzipped to reveal the top underneath); bottom worn on the legs; shoes on the feet; bags on the shoulder or crossbody — never floating. {{fidelity}} BACKGROUND: Pure clean white seamless studio infinity cove — floor and wall blend into a single unbroken white. No props, no texture, no gradient, no shadow on the wall. Only a soft natural contact shadow directly beneath the mannequin's feet on the floor. Lighting: soft diffused frontal studio light, no harsh shadows. The focus is entirely on the clothes. Framing: full-body centered front view, entire figure head to toe visible with even breathing room on all sides. Square 1:1 frame. Photorealistic, sharp focus.`;

export const DEFAULT_IMAGE_FLATLAY = `Editorial fashion flat-lay photograph for a luxury magazine cover. Arrange these clothing items and accessories on a pure white surface, viewed from directly overhead (top-down 90° shot): {{items}}. Composition: lay the pieces out as if a person is wearing the outfit — hat/cap at the top, top/shirt centered below, outerwear overlapping the top (slightly open), trousers/skirt below the top along the vertical center axis (can be folded at the knee for editorial rhythm), shoes at the bottom pointing downward. Bags and accessories rest naturally at the sides. Allow organic overlaps between adjacent pieces (jacket hem over shirt, shoe toe over trouser cuff) — this creates visual flow. NOT a grid, NOT items in separate corners. {{fidelity}} BACKGROUND: Absolutely pure white — no texture, no paper grain, no shadows on the background itself. Each item casts only its own soft, sharp-edged drop shadow directly beneath it, giving a clean floating effect. The shadows are the only visual element besides the clothes. Lighting: bright overhead studio strobe, perfectly even white exposure. Colors must be completely true-to-life. Square 1:1 frame. Top-down overhead view. Photorealistic, ultra-sharp focus, luxury fashion editorial quality.`;

export const DEFAULT_IMAGE_TRYON = `Fashion studio try-on photograph. PERSON: The FIRST reference image shows the subject. Reproduce this exact person — their face, facial features, skin tone, hair colour, hair length, body shape, and proportions precisely. Do NOT alter, idealise, composite, or replace the person with a model. OUTFIT: Dress this exact person in the following items, taken from the remaining reference images: {{items}}. Garment layering: outerwear worn over top; bottom on legs; shoes on feet; bags on shoulder or crossbody — never floating. {{fidelity}} POSE: Simple, confident standing studio pose — feet shoulder-width apart, arms relaxed at sides (or one hand lightly in pocket). Full body visible head to toe. Natural, not stiff. BACKGROUND: Pure white seamless studio infinity cove — floor and wall blend into one unbroken white plane. No props, no texture, no gradient. Only a soft contact shadow directly beneath the feet. LIGHTING: Soft diffused frontal studio strobe, perfectly even, no harsh shadows. Natural skin-tone rendering. Square 1:1 frame. Full body centered. Photorealistic, ultra-sharp focus, luxury fashion editorial quality.`;

// ── Registry ──────────────────────────────────────────────────────────────────
/**
 * The AI outfit generator (lib/server/ai-outfits): how outfits are put
 * together. The structure every outfit needs (shoes, a top and a bottom or a
 * one-piece) and the brief's limits are fixed in the code and checked again
 * by the server; this is the taste on top of them.
 */
export const DEFAULT_AI_OUTFITS_STYLING = `- Colour: build on a clear palette — one or two colours plus neutrals. Tonal outfits (shades of one colour) and monochrome are welcome. Never two loud colours fighting each other; keep warm with warm and cool with cool. A printed or multicolour piece is the only statement: keep everything else plain.
- Style and formality: every piece speaks the same language. Tailoring goes with tailoring or with clean minimal basics; sportswear with sneakers. No running shoes with a suit, no heels with track pants, unless the outfit is deliberately streetwear.
- Proportion: balance volumes — an oversized top with a slim or straight bottom, a fitted top with wide trousers, a long coat over a short or fitted layer.
- Season: the pieces agree on the weather. No shorts or sandals with a wool coat or a puffer; heavy knits and boots for autumn and winter; linen, shorts and sandals for summer.
- One hero: each outfit is built around one piece the rest supports.
- Real life: something a person would wear as it is, today. Nothing costume-like.
- Shoes finish the outfit: their formality matches everything else.`;

/** The AI outfit generator: the house style for outfit names and descriptions. */
export const DEFAULT_AI_OUTFITS_COPY = `Name:
- 2 to 5 words, at most 40 characters, Title Case, in English.
- Specific: the mood, the moment, or the key piece and its colour — "Camel Coat Sunday", "Navy Office Ease", "Off-Duty Denim".
- Never generic ("Casual Look", "Outfit 1", "Stylish Outfit"), never the word "AI", no brand names, no prices, no emoji, no quotation marks.
- Every name in one batch is different.

Description:
- One or two sentences, 120 to 240 characters, in English.
- Name the key pieces with their colours, and say when or where the outfit is worn.
- Only facts from the candidate list: never invent fabrics, fits, details or sustainability claims. Brands only of pieces in the outfit, two at most.
- No prices or currencies (the page shows the live total), no superlatives ("perfect", "must-have", "ultimate"), no emoji, no hashtags, no exclamation marks, no "you'll love".`;

// Every prompt the studio can override, keyed by its settings row. `required`
// lists the placeholders the generator fills in: a prompt without one of them
// runs without that input (no products, no scraped text, no brief), so an
// override missing any is refused rather than saved.

export interface PromptMeta {
  label: string;
  description: string;
  default: string;
  category: "content" | "image" | "outfits";
  required: readonly string[];
}

export const PROMPT_META: Record<string, PromptMeta> = {
  prompt_ai_outfits_styling: {
    label: "AI outfits — Styling rules",
    description: "Как AI собирает образы: цвет, стиль, пропорции, сезон. Структура образа и ограничения запуска (стиль, цвета, бренды, пол) заданы в коде и проверяются сервером — здесь только вкус.",
    default: DEFAULT_AI_OUTFITS_STYLING,
    category: "outfits",
    required: [],
  },
  prompt_ai_outfits_copy: {
    label: "AI outfits — Names and descriptions",
    description: "Правила для названий и описаний образов — везде, где их пишет AI: генерация образов, Rewrite в очереди и в правке образа, Suggest у покупателя на сайте (Builder, «Мои образы»). Сервер всё равно проверяет текст (длина, цены, эмодзи, чужие бренды, общие слова) и заменяет неудачный шаблонным.",
    default: DEFAULT_AI_OUTFITS_COPY,
    category: "outfits",
    required: [],
  },
  prompt_blog_system: {
    label: "Blog — System",
    description: "Системный промт для генерации статей блога. Задаёт роль и формат вывода.",
    default: DEFAULT_BLOG_SYSTEM_PROMPT,
    category: "content",
    required: [],
  },
  prompt_blog_user: {
    label: "Blog — From URL",
    description: "Промт режима «из URL»: чужая статья переписывается в редакционный пост. Используй {{url}} и {{content}} — они подставляются при генерации. Категорию выбирает из редакционной группы.",
    default: DEFAULT_BLOG_USER_PROMPT,
    category: "content",
    required: ["{{content}}"],
  },
  prompt_blog_brief: {
    label: "Blog — From brief",
    description: "Промт режима «из брифа»: несколько строк от команды превращаются в продуктовый пост для клиентов. Используй {{brief}}. Категорию выбирает из продуктовой группы.",
    default: DEFAULT_BLOG_BRIEF_PROMPT,
    category: "content",
    required: ["{{brief}}"],
  },
  prompt_blog_auto: {
    label: "Blog — Automatic articles",
    description: "Промт статей на автомате (G2-29): статья по теме из плана и главному запросу, со ссылками на 3–6 товаров каталога. Используй {{topic}}, {{keyword}}, {{category}} и {{products}}. Сервер всё равно проверяет длину заголовков, ссылки на товары и цены; черновик не сохраняется, если проверка не прошла.",
    default: DEFAULT_BLOG_AUTO_PROMPT,
    category: "content",
    required: ["{{products}}", "{{keyword}}"],
  },
  prompt_email: {
    label: "Email — AI Write",
    description: "Промт для AI-генерации тела письма. Используй {{subject}} и {{brief}}.",
    default: DEFAULT_EMAIL_PROMPT,
    category: "content",
    required: ["{{subject}}", "{{brief}}"],
  },
  prompt_image_fidelity: {
    label: "Image — Fidelity block",
    description: "Блок точности воспроизведения одежды. Вставляется через {{fidelity}} в каждый стиль генерации.",
    default: DEFAULT_IMAGE_FIDELITY,
    category: "image",
    required: [],
  },
  prompt_image_mannequin: {
    label: "Image — Mannequin",
    description: "Промт для генерации на манекене. Используй {{items}} и {{fidelity}}.",
    default: DEFAULT_IMAGE_MANNEQUIN,
    category: "image",
    required: ["{{items}}"],
  },
  prompt_image_flatlay: {
    label: "Image — Flatlay",
    description: "Промт для раскладки на полу/поверхности. Используй {{items}} и {{fidelity}}.",
    default: DEFAULT_IMAGE_FLATLAY,
    category: "image",
    required: ["{{items}}"],
  },
  prompt_image_tryon: {
    label: "Image — Try-on",
    description: "Промт для примерки на человеке. Используй {{items}} и {{fidelity}}.",
    default: DEFAULT_IMAGE_TRYON,
    category: "image",
    required: ["{{items}}"],
  },
};

/** The required placeholders a prompt text leaves out, in registry order. */
export function missingPlaceholders(meta: PromptMeta, text: string): string[] {
  return meta.required.filter((p) => !text.includes(p));
}
