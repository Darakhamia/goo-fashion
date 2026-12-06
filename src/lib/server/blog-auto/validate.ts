/**
 * Checks an automatic article before it is saved as a draft (G2-29).
 *
 * The writer is told the rules; this makes sure they hold. What can be fixed
 * here is fixed: a link to anything but the given products, a second link to
 * the same product and every product link after the sixth are unwrapped to
 * their text. What cannot is returned as a problem: the writer gets another try
 * with the list (write.ts), and when the tries run out nothing is saved.
 */
import type { ArticleProduct } from "./products";
import type { BlogTopic } from "./topics";

export const META_TITLE_MAX = 60;
export const META_DESCRIPTION_MAX = 155;
export const EXCERPT_MAX = 200;
export const MIN_PRODUCT_LINKS = 3;
export const MAX_PRODUCT_LINKS = 6;
export const MIN_WORDS = 500;
export const MAX_WORDS = 1400;

export interface ArticleDraft {
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  body: string;
}

export interface DraftCheck {
  draft: ArticleDraft;
  /** Ids of the products the body links to, in order of first link. */
  linkedIds: string[];
  /** Product links past MAX_PRODUCT_LINKS, unwrapped to plain text. */
  extraLinksDropped: number;
  /** Words in the body, as the length check counts them. */
  words: number;
  problems: string[];
}

const ANCHOR_RE = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
const HREF_RE = /\bhref\s*=\s*["']([^"']*)["']/i;
const ALLOWED_TAGS = new Set(["p", "h2", "h3", "ul", "ol", "li", "strong", "em", "blockquote", "a", "hr"]);

/** "/product/abc", "https://goo…/product/abc" → "abc". */
function productIdFromHref(href: string): string | null {
  const m = /(?:^|\/\/[^/]+)\/product\/([^/?#"']+)/i.exec(href.trim());
  return m ? decodeURIComponent(m[1]) : null;
}

export function countWords(html: string): number {
  return html.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length;
}

/** Amounts written with a currency: "$250", "€1,200", "250 USD". */
function moneyAmounts(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/[$€£₴]\s?(\d[\d,.]*)/g)) out.push(m[1]);
  for (const m of text.matchAll(/(\d[\d,.]*)\s?(?:USD|EUR|GBP|UAH|dollars|euros)\b/gi)) out.push(m[1]);
  return out.map((a) => a.replace(/[,.]+$/, "").replace(/,/g, ""));
}

const PROMO_RE = /\b\d+\s?%\s?off\b|\bdiscount(?:ed|s)?\b|\bon sale\b|\bpromo(?:tion)? code\b|\bcoupon\b|\bclearance\b/i;

export function checkDraft(raw: ArticleDraft, topic: BlogTopic, products: ArticleProduct[]): DraftCheck {
  const problems: string[] = [];
  const allowed = new Map(products.map((p) => [p.id, p]));
  const linkedIds: string[] = [];

  let extraLinksDropped = 0;

  // Links: keep the given products, unwrap the rest. One link per product, and
  // the first MAX_PRODUCT_LINKS only — a seventh link is not worth losing the
  // article over (two runs on prod 06.12 failed on it), so it becomes text.
  let body = (raw.body ?? "").trim().replace(ANCHOR_RE, (whole, attrs: string, text: string) => {
    const href = HREF_RE.exec(attrs)?.[1] ?? "";
    const id = productIdFromHref(href);
    if (!id || !allowed.has(id) || linkedIds.includes(id)) return text;
    if (linkedIds.length >= MAX_PRODUCT_LINKS) {
      extraLinksDropped++;
      return text;
    }
    linkedIds.push(id);
    return `<a href="${allowed.get(id)!.path}">${text}</a>`;
  });
  // The page renders the title as the h1, and the cover is its own field.
  body = body.replace(/<\/?h1\b[^>]*>/gi, "").replace(/<img\b[^>]*>/gi, "");

  const draft: ArticleDraft = {
    title: (raw.title ?? "").trim(),
    metaTitle: (raw.metaTitle ?? "").trim(),
    metaDescription: (raw.metaDescription ?? "").trim(),
    excerpt: (raw.excerpt ?? "").trim(),
    body,
  };

  if (!draft.title) problems.push("title is empty");
  if (!draft.metaTitle) problems.push("metaTitle is empty");
  else if (draft.metaTitle.length > META_TITLE_MAX)
    problems.push(`metaTitle is ${draft.metaTitle.length} characters, the limit is ${META_TITLE_MAX}`);
  if (!draft.metaDescription) problems.push("metaDescription is empty");
  else if (draft.metaDescription.length > META_DESCRIPTION_MAX)
    problems.push(`metaDescription is ${draft.metaDescription.length} characters, the limit is ${META_DESCRIPTION_MAX}`);
  if (draft.excerpt.length > EXCERPT_MAX)
    problems.push(`excerpt is ${draft.excerpt.length} characters, the limit is ${EXCERPT_MAX}`);

  const keywordWords = topic.keyword.toLowerCase().split(/\s+/).filter(Boolean);
  const titles = `${draft.title} ${draft.metaTitle}`.toLowerCase();
  if (!keywordWords.every((w) => titles.includes(w)))
    problems.push(`the main query "${topic.keyword}" is not in title or metaTitle`);

  const n = countWords(body);
  if (n < MIN_WORDS) problems.push(`body has ${n} words, at least ${MIN_WORDS} are needed`);
  if (n > MAX_WORDS) problems.push(`body has ${n} words, at most ${MAX_WORDS}`);

  if (linkedIds.length < MIN_PRODUCT_LINKS)
    problems.push(
      `body links ${linkedIds.length} of the given products, at least ${MIN_PRODUCT_LINKS} are needed — use their exact paths`,
    );

  const tags = [...body.matchAll(/<\/?([a-z][a-z0-9]*)\b/gi)].map((m) => m[1].toLowerCase());
  const stray = [...new Set(tags.filter((t) => !ALLOWED_TAGS.has(t)))];
  if (stray.length) problems.push(`body uses tags outside the list: ${stray.join(", ")}`);

  // Prices: only the ones given, and no sales talk — a price or discount we
  // made up is the one thing a reader can catch us on at the store.
  const known = new Set(products.flatMap((p) => moneyAmounts(p.priceLabel)));
  const text = `${draft.title} ${draft.metaTitle} ${draft.metaDescription} ${draft.excerpt} ${body}`;
  const invented = [...new Set(moneyAmounts(text).filter((a) => !known.has(a)))];
  if (invented.length) problems.push(`prices not in the product list: ${invented.join(", ")}`);
  const promo = PROMO_RE.exec(text);
  if (promo) problems.push(`sales talk is not allowed: "${promo[0]}"`);

  return { draft, linkedIds, extraLinksDropped, words: n, problems };
}
