/**
 * Cache-Control for public lists that change only when an admin edits them
 * (brands, the category tree, colour groups).
 *
 * The browser keeps the answer for a minute and any shared cache for five,
 * serving it up to ten minutes stale while it refetches. So an edit in the
 * admin panel reaches visitors within about a minute, or six with a shared
 * cache in between. The admin editors themselves read with `cache: "no-store"`
 * and see their edits at once. Only successful answers carry it: errors stay
 * uncached.
 */
export const PUBLIC_LIST_CACHE = "public, max-age=60, s-maxage=300, stale-while-revalidate=600";
