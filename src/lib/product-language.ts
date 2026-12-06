/**
 * Which of a product's shopper-facing texts are not in English (G2-04).
 *
 * The site is English; stores in Ukraine and Russia write their pages in
 * Russian or Ukrainian, and those words used to reach the catalogue as they
 * were. "Not English" is read here as "has a Cyrillic letter": every such
 * product so far came from a Cyrillic store page, and a script test is exact,
 * free and the same in the browser and on the server. A French or German
 * description is not caught — none has been seen, and telling those from
 * English takes a model, not a regex.
 *
 * No imports, so the admin's Products list (the "Not in English" filter) and
 * the server (the import and the fix run) read one definition.
 */

/** The texts a shopper reads on a card and a product page. */
export const TEXT_FIELDS = ["name", "description", "material", "colors"] as const;
export type TextField = (typeof TEXT_FIELDS)[number];

export interface ProductText {
  name?: string | null;
  description?: string | null;
  material?: string | null;
  colors?: readonly string[] | null;
}

const CYRILLIC = /\p{Script=Cyrillic}/u;

/** Has a letter that is not English: Russian, Ukrainian, any Cyrillic. */
export function hasCyrillic(value: string | null | undefined): boolean {
  return !!value && CYRILLIC.test(value);
}

/** The fields of this product that still need translating; empty when it is clean. */
export function nonEnglishFields(p: ProductText): TextField[] {
  const out: TextField[] = [];
  if (hasCyrillic(p.name)) out.push("name");
  if (hasCyrillic(p.description)) out.push("description");
  if (hasCyrillic(p.material)) out.push("material");
  if ((p.colors ?? []).some((c) => hasCyrillic(c))) out.push("colors");
  return out;
}

/**
 * The same test as a PostgREST filter, for a count without reading the
 * catalogue (the dashboard). Name, description and material only: PostgREST
 * cannot run a regex over an array column, so a product whose colour label
 * alone is Cyrillic is found by the Products filter and the fix run, which
 * read the rows, and not by this count.
 */
export const NON_ENGLISH_OR_FILTER = (["name", "description", "material"] as const)
  .map((column) => `${column}.match.[А-Яа-яЁёІіЇїЄєҐґ]`)
  .join(",");
