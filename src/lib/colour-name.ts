/**
 * Colour names that are never shown and never imported (G2-159).
 *
 * Two kinds of string reach the colour field and are not a colour anyone can
 * read:
 *
 *   - names with no Latin or Cyrillic letter at all — a Chinese storefront's
 *     "纯灰/粉笔白/核心黑" (grey / chalk white / core black). The site speaks
 *     English and Ukrainian; such a label says nothing to a shopper, and the
 *     swatch's colour dot already shows the colour;
 *   - names of a thing rather than a colour — Hellstar's colour option reads
 *     "SPORTS BOTTLE" on 56 products. Only object words that no colourway uses
 *     on their own are listed; "Bottle Green" is a colour and stays, and
 *     "lighter" is a thing only alone or as "cigarette lighter" ("Lighter Blue"
 *     is a colour).
 *
 * Pure and dependency-free: the import (`looksLikeColourLabel`) and the shop
 * window (`ProductClient`) use the same rule.
 */

/** A letter of a script the site is written in. */
const READABLE = /[\p{Script=Latin}\p{Script=Cyrillic}]/u;

/** Things, not colours, that stores put in their colour option. */
const OBJECT_WORDS =
  /\b(?:sports? bottles?|water bottles?|bottles?(?!\s*green)|stickers?|posters?|key ?chains?|key ?rings?|lanyards?|cigarette lighters?|^lighters?$|ashtrays?|mugs?|tumblers?|gift ?cards?|e-?gift|gift ?boxe?s?)\b/i;

/** True for a colour name that should be neither stored nor shown. */
export function isJunkColourName(name: string | null | undefined): boolean {
  const v = (name ?? "").trim();
  if (!v) return false;
  if (!READABLE.test(v)) return true;
  return OBJECT_WORDS.test(v);
}

/** The colour name to show, or "" when it is junk. */
export function shownColourName(name: string | null | undefined): string {
  const v = (name ?? "").trim();
  return v && !isJunkColourName(v) ? v : "";
}
