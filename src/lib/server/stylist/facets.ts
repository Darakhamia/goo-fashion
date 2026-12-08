/**
 * The AI stylist's index of the catalogue (G2-39): what each product is, in
 * the words a stylist thinks in — type, colour, style, season, occasion — and
 * the same five read out of a shopper's request.
 *
 * Until now the stylist saw a product as its name, brand, category and price.
 * Most names are a model or a code ("M-233-C6", "Gel-1130"), no product in the
 * catalogue has a description, and colour, season and occasion were never in
 * the prompt. So "black boots for winter" got whatever boots the word search
 * listed first — tan sandals-boots and white sneakers among them — and the
 * model had no way to tell which piece was which.
 *
 * Everything here is read by rules from what the product already carries:
 * category, subcategory, name, the colour field, material and the style tags.
 * No model, no paid call, no database column: the facets are worked out for
 * the short candidate list of one turn, in microseconds. The vocabularies are
 * the shared ones — garments (`lib/taxonomy/garments`), colours
 * (`lib/taxonomy/colours` through `colorWordsIn`), styles (`lib/taxonomy/styles`,
 * `brand-styles`) — so the stylist reads a product the way the importer filed it.
 *
 * Season and occasion are deliberately cautious: only a piece that clearly
 * belongs to a season (a puffer, sandals, shorts) gets one; a T-shirt or jeans
 * stays "any season". A wrong "summer only" would hide a base layer from a
 * winter look; a missing one only leaves the piece unranked.
 */
import { matchGarment } from "@/lib/taxonomy/garments";
import { brandStyle } from "@/lib/taxonomy/brand-styles";
import { inferStyleKeywords } from "@/lib/taxonomy/styles";
import { normalizeStyleKeywords } from "@/lib/style-keywords";
import { canonicalColor, colorWordsIn, type BaseColor } from "@/lib/server/product-fields";
import type { Season, StyleKeyword } from "@/lib/types";

export type Occasion = "everyday" | "office" | "evening" | "formal" | "sport" | "vacation";

export const OCCASIONS: readonly Occasion[] = ["everyday", "office", "evening", "formal", "sport", "vacation"];

/** What the stylist is told about one product. */
export interface ProductFacets {
  /** The garment as a shopper names it: "Puffer Jackets", "Boots", "T-Shirts". */
  type: string;
  /** The garment type id from the dictionary, when the name gives one. */
  typeId: string | null;
  /** Base colours, main first. Empty when neither the colour field nor the name says. */
  colours: BaseColor[];
  styles: StyleKeyword[];
  /** Seasons the piece is for. Empty: any season. */
  seasons: Season[];
  occasions: Occasion[];
}

/** The product fields the facets are read from — any subset of a row. */
export interface FacetSource {
  name?: string | null;
  brand?: string | null;
  category?: string | null;
  subcategory?: string | null;
  colors?: readonly string[] | null;
  material?: string | null;
  description?: string | null;
  style_keywords?: readonly string[] | null;
}

// ── Seasons ─────────────────────────────────────────────────────────────────

const COLD: Season[] = ["autumn", "winter"];
const MILD: Season[] = ["spring", "autumn"];
const WARM: Season[] = ["spring", "summer"];
const HOT: Season[] = ["summer"];

/** Garment types that belong to a season whatever they are made of. */
const TYPE_SEASONS: Record<string, Season[]> = {
  puffer: COLD, parka: COLD, "shearling-coat": COLD, overcoat: COLD, peacoat: COLD, coat: COLD,
  cape: COLD, "fleece-jacket": COLD, turtleneck: COLD, sweater: COLD, knit: COLD, cardigan: COLD,
  gloves: COLD,
  bomber: MILD, biker: MILD, "leather-jacket": MILD, "denim-jacket": MILD, windbreaker: MILD,
  "track-jacket": MILD, varsity: MILD, harrington: MILD, "workwear-jacket": MILD, jacket: MILD,
  trench: MILD, raincoat: MILD, gilet: MILD, overshirt: MILD, "sweater-vest": MILD,
  hoodie: MILD, sweatshirt: MILD, "zip-up": MILD, "half-zip": MILD,
  shorts: HOT, swimwear: HOT, sandals: HOT, "sandal-model": HOT, espadrilles: HOT, tank: WARM,
  camisole: WARM, "crop-top": WARM, bralette: WARM,
  boots: COLD, "boot-model": COLD,
};

/** Subcategories, for the products whose name names no garment. */
const SUBCATEGORY_SEASONS: Record<string, Season[]> = {
  Coats: COLD, Parkas: COLD, Puffers: COLD, Fleeces: COLD, Knitwear: COLD,
  Boots: COLD, Jackets: MILD, "Bomber Jackets": MILD, "Track Jackets": MILD, Raincoats: MILD,
  Vests: MILD, Hoodies: MILD, Sweatshirts: MILD, Shorts: HOT, Sandals: HOT, "Flip-Flops": HOT,
  "Tank-Tops": WARM, Bralettes: WARM, Swimwear: HOT,
};

/** Words in the name or material that move a piece to the cold or warm months. */
const COLD_WORDS =
  /\b(?:wool|woollen|woolen|cashmere|merino|alpaca|mohair|shearling|sherpa|fleece|down|puffer|puffa|padded|quilted|insulated|thermal|corduroy|flannel|beanie|fur|faux[\s-]?fur|teddy|borg|gore-?tex)\b|шерст|вовн|кашемир|пух|утепл|флис|фліс/i;
const WARM_WORDS =
  /\b(?:linen|seersucker|sleeveless|swim|slides?|flip[\s-]?flops?|mesh|straw|raffia|crochet|hawaiian|resort|bucket[\s-]?hat)\b|лён|льнян|лляний|сітка|сетк/i;

/**
 * Slip-on boots, sandal-boots and the like are filed as boots; a "boot" that
 * says it is open or summer is not a winter piece.
 */
const NOT_WINTER_BOOT = /\b(?:sandal|summer|open[\s-]?toe|mesh|peep[\s-]?toe)\b/i;

function seasonsOf(typeId: string | null, subcategory: string, text: string): Season[] {
  const coldWord = COLD_WORDS.test(text);
  const warmWord = WARM_WORDS.test(text);
  let seasons = (typeId && TYPE_SEASONS[typeId]) || SUBCATEGORY_SEASONS[subcategory] || [];
  if ((typeId === "boots" || typeId === "boot-model" || subcategory === "Boots") && NOT_WINTER_BOOT.test(text)) {
    seasons = MILD;
  }
  if (coldWord && !warmWord) return seasons === HOT || seasons === WARM ? seasons : COLD;
  if (warmWord && !coldWord) return seasons === COLD || seasons === MILD ? seasons : seasons.length ? seasons : WARM;
  return seasons;
}

// ── Occasions ───────────────────────────────────────────────────────────────

const TYPE_OCCASIONS: Record<string, Occasion[]> = {
  suit: ["office", "formal"], blazer: ["office", "formal", "evening"], waistcoat: ["formal", "office"],
  tie: ["formal", "office"], "dress-shoes": ["office", "formal"], loafers: ["office", "everyday"],
  heels: ["evening", "formal"], clutch: ["evening", "formal"], jewellery: ["evening"],
  camisole: ["evening"], bodysuit: ["evening"], dress: ["evening", "everyday"],
  overcoat: ["office", "everyday"], trench: ["office", "everyday"], peacoat: ["office", "everyday"],
  coat: ["office", "everyday"], turtleneck: ["office", "everyday"], "knit-polo": ["office", "everyday"],
  cardigan: ["office", "everyday"], shirt: ["office", "everyday"], blouse: ["office", "evening"],
  chino: ["office", "everyday"], trousers: ["office", "everyday"], "work-bag": ["office"],
  tote: ["office", "everyday"], watch: ["office", "everyday"], belt: ["office", "everyday"],
  leggings: ["sport"], jogger: ["sport", "everyday"], "track-jacket": ["sport", "everyday"],
  windbreaker: ["sport", "everyday"], jersey: ["sport"],
  swimwear: ["vacation"], sandals: ["vacation", "everyday"], "sandal-model": ["vacation", "everyday"],
  espadrilles: ["vacation"], shorts: ["vacation", "everyday"], sunglasses: ["vacation", "everyday"],
  tshirt: ["everyday"], longsleeve: ["everyday"], hoodie: ["everyday"], sweatshirt: ["everyday"],
  "zip-up": ["everyday"], "half-zip": ["everyday", "sport"], polo: ["everyday", "office"],
  jeans: ["everyday"], denim: ["everyday"], cargo: ["everyday"], workpant: ["everyday"],
  sneakers: ["everyday"], "sneaker-model": ["everyday"], boots: ["everyday"], "boot-model": ["everyday"],
  bomber: ["everyday"], "denim-jacket": ["everyday"], biker: ["everyday", "evening"],
  "leather-jacket": ["everyday", "evening"], puffer: ["everyday"], parka: ["everyday"],
  "fleece-jacket": ["everyday"], varsity: ["everyday"], harrington: ["everyday"],
  "workwear-jacket": ["everyday"], jacket: ["everyday"], overshirt: ["everyday"],
  sweater: ["everyday", "office"], knit: ["everyday"], backpack: ["everyday"], crossbody: ["everyday"],
  "belt-bag": ["everyday"], hats: ["everyday"], socks: ["everyday"], skirt: ["everyday", "office"],
  tank: ["everyday", "sport", "vacation"], "crop-top": ["everyday", "evening"], bralette: ["evening"],
  mules: ["everyday", "office"], flats: ["everyday", "office"], "travel-bag": ["vacation"],
};

const SUBCATEGORY_OCCASIONS: Record<string, Occasion[]> = {
  Blazers: ["office", "formal", "evening"], Suits: ["office", "formal"], Shirts: ["office", "everyday"],
  Pants: ["office", "everyday"], Dresses: ["evening", "everyday"], Skirts: ["everyday", "office"],
  Blouses: ["office", "evening"], Corsets: ["evening"], Bralettes: ["evening"],
  "T-Shirts": ["everyday"], Hoodies: ["everyday"], Sweatshirts: ["everyday"], Jeans: ["everyday"],
  Sneakers: ["everyday"], Boots: ["everyday"], Sandals: ["vacation", "everyday"], Shorts: ["vacation", "everyday"],
  "Flip-Flops": ["vacation"], Swimwear: ["vacation"], Sunglasses: ["vacation", "everyday"],
  "Track Jackets": ["sport", "everyday"], "Polo Shirts": ["everyday", "office"], Coats: ["office", "everyday"],
  Jackets: ["everyday"], Knitwear: ["everyday", "office"], Watches: ["office", "everyday"],
  Belts: ["office", "everyday"], Bags: ["everyday"], Hats: ["everyday"], "Tank-Tops": ["everyday", "sport"],
};

const SPORT_WORDS =
  /\b(?:running|runner|run|training|trainer|gym|workout|performance|athletic|tech|dri[\s-]?fit|compression|track|yoga|tennis|football|basketball|trail|hiking|ski|marathon|sports?)\b/i;
const EVENING_WORDS = /\b(?:satin|silk|sequin|sequined|velvet|lace|slip|cocktail|evening|party|corset|sheer|metallic|rhinestone)\b/i;
const FORMAL_WORDS = /\b(?:tuxedo|dinner[\s-]?jacket|oxford|derby|brogue|tailored|pleated)\b/i;
const VACATION_WORDS = /\b(?:linen|swim|beach|resort|hawaiian|straw|raffia|slides?|flip[\s-]?flops?)\b/i;

function add<T>(list: T[], ...values: T[]): void {
  for (const v of values) if (!list.includes(v)) list.push(v);
}

function occasionsOf(typeId: string | null, subcategory: string, text: string, styles: StyleKeyword[]): Occasion[] {
  const out: Occasion[] = [...((typeId && TYPE_OCCASIONS[typeId]) || SUBCATEGORY_OCCASIONS[subcategory] || [])];
  // "Sporty" alone is on every sneaker in the catalogue; only with a word that
  // says training is the piece for sport.
  if (SPORT_WORDS.test(text)) add(out, "sport");
  if (EVENING_WORDS.test(text)) add(out, "evening");
  if (FORMAL_WORDS.test(text)) add(out, "formal");
  if (VACATION_WORDS.test(text)) add(out, "vacation");
  if (styles.includes("classic") && out.includes("everyday") && !out.includes("office")
      && /^(?:shirt|trousers|chino|knit|sweater|loafers|coat)$/.test(typeId ?? "")) add(out, "office");
  if (!out.length) add(out, "everyday");
  return out;
}

// ── One product ─────────────────────────────────────────────────────────────

function coloursOf(src: FacetSource): BaseColor[] {
  const out: BaseColor[] = [];
  for (const label of src.colors ?? []) {
    const base = canonicalColor(label, "field");
    if (base) add(out, base);
  }
  // A name states the colourway when the colour field is empty ("Tee Grey & Red").
  if (!out.length) for (const c of colorWordsIn(src.name ?? "", "text")) add(out, c);
  return out.slice(0, 3);
}

export function productFacets(src: FacetSource): ProductFacets {
  const name = src.name ?? "";
  const category = src.category ?? "";
  const subcategory = src.subcategory ?? "";
  const match = matchGarment(name);
  // The name's garment only when it agrees with how the product is filed: a
  // bag called "Boot Bag" is still a bag.
  const type = match && match.type.category === category ? match.type : null;
  const typeId = type?.id ?? null;
  const typeLabel = type?.labels[0] ?? (subcategory || category);

  const text = [name, src.material ?? "", src.description ?? ""].join(" ");
  let styles = normalizeStyleKeywords(src.style_keywords ?? []);
  if (!styles.length) {
    const fromBrand = brandStyle(src.brand ?? "")?.style;
    styles = fromBrand ? [fromBrand] : inferStyleKeywords(`${name} ${subcategory}`, 2);
  }

  return {
    type: typeLabel,
    typeId,
    colours: coloursOf(src),
    styles,
    seasons: seasonsOf(typeId, subcategory, text),
    occasions: occasionsOf(typeId, subcategory, text, styles),
  };
}

/** The facets as they go into the stylist's product line. */
export function facetText(f: ProductFacets): string {
  const parts = [
    `colour: ${f.colours.length ? f.colours.join("/") : "?"}`,
    `season: ${f.seasons.length ? f.seasons.join("/") : "any"}`,
    `for: ${f.occasions.join("/")}`,
  ];
  if (f.styles.length) parts.push(`style: ${f.styles.join("/")}`);
  return parts.join(" | ");
}

// ── The request ─────────────────────────────────────────────────────────────

/** What a request asks for beyond garments, gender and budget. */
export interface RequestFacets {
  /** Garment type ids the request names (stylist/intent), to put first within a category. */
  types: string[];
  colours: BaseColor[];
  /** Colours the shopper said no to ("not black", "без чёрного"). */
  avoidColours: BaseColor[];
  seasons: Season[];
  occasions: Occasion[];
  styles: StyleKeyword[];
}

const SEASON_WORDS: ReadonlyArray<readonly [RegExp, Season[]]> = [
  [/^(?:winter|wintry|зим\p{L}*|взимку|hiver|invierno|inverno|winterjacke|zimow\p{L}*|zima)$/u, ["winter"]],
  [/^(?:cold|freezing|snow|холод\p{L}*|мороз\p{L}*|снег\p{L}*|сніг\p{L}*|kalt|froid)$/u, ["winter"]],
  [/^(?:summer|лет[оа]м?|летн\p{L}*|літ[оа]|літн\p{L}*|влітку|été|verano|estate|sommer|lato|letni\p{L}*)$/u, ["summer"]],
  [/^(?:hot|heat|жар\p{L}*|спек\p{L}*|heiß|chaud)$/u, ["summer"]],
  [/^(?:autumn|fall|осен\p{L}*|осін\p{L}*|восени|automne|otoño|autunno|herbst|jesie\p{L}*)$/u, ["autumn"]],
  [/^(?:spring|весн\p{L}*|весен\p{L}*|навесні|printemps|primavera|frühling|wiosn\p{L}*)$/u, ["spring"]],
];

const OCCASION_WORDS: ReadonlyArray<readonly [RegExp, Occasion]> = [
  [/^(?:office|work|business|meeting|interview|офис\p{L}*|офіс\p{L}*|работ\p{L}*|робот\p{L}*|собесед\p{L}*|співбесід\p{L}*|делов\p{L}*|ділов\p{L}*|büro|bureau|oficina|ufficio|biur\p{L}*)$/u, "office"],
  [/^(?:date|dinner|party|club|evening|night|cocktail|свидан\p{L}*|побачен\p{L}*|вечер\p{L}*|вечір\p{L}*|вечірк\p{L}*|ужин\p{L}*|вечеря|клуб\p{L}*|soirée|fiesta|festa|party)$/u, "evening"],
  [/^(?:wedding|gala|formal|ceremony|reception|embassy|tuxedo|свадьб\p{L}*|весілл\p{L}*|торжеств\p{L}*|урочист\p{L}*|hochzeit|mariage|boda|matrimonio|ślub\p{L}*)$/u, "formal"],
  [/^(?:gym|workout|training|run|running|sport|sports|fitness|yoga|спорт\p{L}*|трениров\p{L}*|тренуван\p{L}*|бег|біг|фитнес|фітнес)$/u, "sport"],
  [/^(?:beach|vacation|holiday|resort|seaside|trip|пляж\p{L}*|отпуск\p{L}*|відпуст\p{L}*|море|моря|курорт\p{L}*|vacances|vacaciones|vacanza|urlaub|strand|plage|playa|spiaggia)$/u, "vacation"],
  [/^(?:everyday|daily|casual|weekend|walk|city|повседнев\p{L}*|повсякден\p{L}*|каждый|прогулк\p{L}*|прогулян\p{L}*|выходн\p{L}*|вихідн\p{L}*|alltag)$/u, "everyday"],
];

const STYLE_WORDS: ReadonlyArray<readonly [RegExp, StyleKeyword]> = [
  [/^(?:minimal|minimalist|minimalism|clean|минимал\p{L}*|мінімал\p{L}*)$/u, "minimal"],
  [/^(?:classic|classy|elegant|smart|timeless|old[\s-]?money|tailored|классич\p{L}*|класичн\p{L}*|элегантн\p{L}*|елегантн\p{L}*|классик\p{L}*)$/u, "classic"],
  [/^(?:streetwear|street|urban|skate|уличн\p{L}*|вуличн\p{L}*|стрит\p{L}*|оверсайз|oversized)$/u, "streetwear"],
  [/^(?:sporty|athleisure|спортивн\p{L}*)$/u, "sporty"],
  [/^(?:casual|relaxed|кэжуал|кежуал|расслабл\p{L}*)$/u, "casual"],
];

const NEGATION = /^(?:no|not|without|never|avoid|except|без|не|ні|кроме|крім|ohne|sans|sin|senza|bez)$/u;

function requestWords(text: string): string[] {
  return (text ?? "").toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
}

/**
 * A colour word in a sentence, declined or not. The colour dictionary holds
 * the base forms ("schwarz", "noir", "nero"); a request says "schwarze Jeans",
 * "une robe noire", "camicia bianca". Russian and Ukrainian forms are stems in
 * the dictionary already.
 */
function requestColour(word: string): BaseColor | undefined {
  if (word.length < 3) return undefined;
  const forms = [word, word.replace(/(?:en|er|es|em|e|s)$/u, ""), word.replace(/[aei]$/u, "o")];
  for (const form of forms) {
    if (form.length < 3) continue;
    const colour = canonicalColor(form, "text");
    if (colour) return colour;
  }
  return undefined;
}

/** Garment words that name a kind only in general (as in lib/taxonomy/garments). */
const GENERIC_REQUEST_TYPES = new Set([
  "jacket", "coat", "outerwear", "sweater", "knit", "shirt", "crewneck", "top", "denim",
  "trousers", "boots", "sandals", "sneakers", "shoes", "bag",
]);

/**
 * Colour, season, occasion and style a request names. `types` are the garment
 * type ids stylist/intent read from the same text.
 */
export function readRequestFacets(text: string, types: readonly string[] = []): RequestFacets {
  // "Bomber jacket" names a bomber; "jacket" alone would rank every jacket the same.
  const specific = types.filter((t) => !GENERIC_REQUEST_TYPES.has(t));
  const out: RequestFacets = {
    types: specific.length ? specific : [...types],
    colours: [], avoidColours: [], seasons: [], occasions: [], styles: [],
  };
  const words = requestWords(text);
  words.forEach((word, i) => {
    {
      const colour = requestColour(word);
      if (colour) {
        const negated = NEGATION.test(words[i - 1] ?? "") || NEGATION.test(words[i - 2] ?? "");
        add(negated ? out.avoidColours : out.colours, colour);
      }
    }
    for (const [re, seasons] of SEASON_WORDS) if (re.test(word)) add(out.seasons, ...seasons);
    for (const [re, occasion] of OCCASION_WORDS) if (re.test(word)) add(out.occasions, occasion);
    for (const [re, style] of STYLE_WORDS) if (re.test(word)) add(out.styles, style);
  });
  // "Casual" names a style and an occasion; as a style it says more.
  out.colours = out.colours.filter((c) => !out.avoidColours.includes(c));
  return out;
}

export function hasRequestFacets(r: RequestFacets): boolean {
  // Garment types alone do not widen the pool: the database already prefers
  // their subcategories. They only order a pool widened for another reason.
  return Boolean(r.colours.length || r.avoidColours.length || r.seasons.length || r.occasions.length || r.styles.length);
}

// ── Fit ─────────────────────────────────────────────────────────────────────

/**
 * How well a product answers the request's facets. Positive: it matches what
 * was asked; negative: it contradicts it (a black piece when black was ruled
 * out, sandals for winter). Zero when the request says nothing it can answer.
 */
export function facetScore(f: ProductFacets, r: RequestFacets): number {
  let score = 0;
  // The garment asked for comes first: a green bomber before a green parka.
  if (r.types.length && f.typeId && r.types.includes(f.typeId)) score += 3;
  if (r.colours.length) {
    if (f.colours.some((c) => r.colours.includes(c))) score += f.colours[0] && r.colours.includes(f.colours[0]) ? 3 : 2;
    else if (f.colours.length) score -= 1;
  }
  if (r.avoidColours.length && f.colours[0] && r.avoidColours.includes(f.colours[0])) score -= 3;
  if (r.seasons.length && f.seasons.length) {
    score += f.seasons.some((s) => r.seasons.includes(s)) ? 1.5 : -3;
  }
  if (r.occasions.length) {
    if (f.occasions.some((o) => r.occasions.includes(o))) score += 2;
    else score -= 1;
  }
  if (r.styles.length && f.styles.some((s) => r.styles.includes(s))) score += 1;
  return score;
}

export interface Rankable {
  id: string;
  category: string;
}

/**
 * The candidate list re-ordered by fit, keeping what the database function
 * guarantees: at most `perCategory` pieces of one category, and the categories
 * taking turns. Within a category the better fit comes first; on a tie the
 * database's own order (word match, preferred subcategory) stands.
 */
export function rankByFacets<T extends Rankable>(
  products: readonly T[],
  facetsOf: (p: T) => ProductFacets,
  request: RequestFacets,
  opts: { perCategory: number; limit: number }
): T[] {
  const byCategory = new Map<string, Array<{ p: T; score: number; at: number }>>();
  products.forEach((p, at) => {
    const list = byCategory.get(p.category) ?? [];
    list.push({ p, score: facetScore(facetsOf(p), request), at });
    byCategory.set(p.category, list);
  });
  const queues = [...byCategory.values()].map((list) =>
    list.sort((a, b) => b.score - a.score || a.at - b.at).slice(0, opts.perCategory)
  );
  // Categories in the order their first piece came, as the database listed them.
  queues.sort((a, b) => Math.min(...a.map((x) => x.at)) - Math.min(...b.map((x) => x.at)));
  const out: T[] = [];
  for (let turn = 0; out.length < opts.limit; turn++) {
    let added = false;
    for (const q of queues) {
      if (turn < q.length && out.length < opts.limit) {
        out.push(q[turn].p);
        added = true;
      }
    }
    if (!added) break;
  }
  return out;
}
