/**
 * The candidate list of one stylist turn, from the database's rows to the list
 * the model sees (G2-39).
 *
 * `stylist_candidates` (migration 033) knows words, categories, gender and
 * budget, and since 049 puts a colour the shopper names first. It does not
 * know season or occasion, so a request that names colour, season, occasion
 * or style ("black boots for winter", "a dress for a wedding") asks it for a
 * wider pool — three times the places — and the pool is re-ordered here by the
 * facets of `./facets` and cut back to the usual size, keeping the categories'
 * turns. A request that names none of them gets exactly the list it got before.
 *
 * Pure, so the chat route and the offline check (`scripts/stylist-eval`) run
 * the same steps.
 */
import type { CandidateParams } from "./request";
import type { BaseColor } from "@/lib/server/product-fields";
import {
  hasRequestFacets,
  productFacets,
  rankByFacets,
  type FacetSource,
  type ProductFacets,
  type RequestFacets,
} from "./facets";

/** How much wider the pool is when the list is re-ordered by facets. */
export const POOL_FACTOR = 3;
/**
 * The most rows asked for. The colour field is fetched for them by id in one
 * request, and 144 ids keep that request's address under 6 KB.
 */
export const MAX_POOL = 144;

/**
 * A base colour as its `color_groups` name: "green" → "Green". The twelve base
 * colours and the group names are the same words (BASE_COLOR_GROUP in
 * lib/server/product-fields).
 */
function groupName(colour: BaseColor): string {
  return colour.charAt(0).toUpperCase() + colour.slice(1);
}

/**
 * The database call for this turn: the usual one, or a wider pool. A request
 * that names a colour also asks the database to put that colour first
 * (migration 049): the colour field is not in the search text, so without it
 * "green bomber jacket" got the bombers the words found first, whatever colour.
 */
export function poolParams(params: CandidateParams, request: RequestFacets): CandidateParams {
  if (!hasRequestFacets(request)) return params;
  return {
    ...params,
    match_count: Math.min(MAX_POOL, params.match_count * POOL_FACTOR),
    per_category: params.per_category * POOL_FACTOR,
    ...(request.colours.length ? { prefer_color_groups: request.colours.map(groupName) } : {}),
    ...(request.avoidColours.length ? { avoid_color_groups: request.avoidColours.map(groupName) } : {}),
  };
}

/** The same call without the colour arguments, for a database without 049. */
export function withoutColour(params: CandidateParams): CandidateParams {
  const rest = { ...params };
  delete rest.prefer_color_groups;
  delete rest.avoid_color_groups;
  return rest;
}

export function hasColour(params: CandidateParams): boolean {
  return Boolean(params.prefer_color_groups || params.avoid_color_groups);
}

/**
 * Facets already read, by product. Reading one costs about half a millisecond
 * (the garment dictionary is a few hundred patterns), so a 144-row pool is
 * ~70 ms the first time and nothing after: the same products come back turn
 * after turn. The key carries the fields the facets are read from, so an
 * edited product is read again. Bounded by the size of the catalogue.
 */
const FACET_CACHE = new Map<string, ProductFacets>();
const FACET_CACHE_MAX = 20_000;

function cachedFacets(id: string, src: FacetSource): ProductFacets {
  const key = [id, src.name, src.category, src.subcategory, (src.colors ?? []).join(","), src.material,
    (src.style_keywords ?? []).join(","), src.brand].join("\u0001");
  let f = FACET_CACHE.get(key);
  if (!f) {
    f = productFacets(src);
    if (FACET_CACHE.size >= FACET_CACHE_MAX) FACET_CACHE.delete(FACET_CACHE.keys().next().value!);
    FACET_CACHE.set(key, f);
  }
  return f;
}

export interface CandidateRow extends FacetSource {
  id: string;
  category: string;
}

/**
 * The pool with each product's facets, re-ordered and cut to the turn's size
 * when the request names facets. `extra` holds the fields the database function
 * does not return (colour field, material), by id; a product missing there is
 * read from its name alone.
 */
export function finishCandidates<T extends CandidateRow>(
  rows: readonly T[],
  extra: ReadonlyMap<string, Pick<FacetSource, "colors" | "material">>,
  request: RequestFacets,
  params: CandidateParams
): Array<T & { facets: ProductFacets }> {
  const withFacets = rows.map((row) => {
    const more = extra.get(row.id);
    const merged = { ...row, colors: more?.colors ?? row.colors, material: more?.material ?? row.material };
    return { ...merged, facets: cachedFacets(row.id, merged) };
  });
  if (!hasRequestFacets(request)) return withFacets.slice(0, params.match_count);
  return rankByFacets(withFacets, (p) => p.facets, request, {
    perCategory: params.per_category,
    limit: params.match_count,
  });
}
