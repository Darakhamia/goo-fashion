/**
 * A brand or category page's count and number of pages (G2-125). No imports,
 * so `npm run category:check` runs it in plain Node.
 *
 * The database pages through its rows, the hidden ones (no photo, G2-85) too,
 * `perPage` at a time, and the grid leaves the hidden out. So the pages follow
 * the rows — counted by the cards, the last piece would fall past the last
 * page — and the count is the cards, what the page's "See all" catalogue counts.
 */
export function landingNumbers(rows: number, hidden: number, perPage: number): { count: number; pages: number } {
  return { count: Math.max(0, rows - hidden), pages: Math.max(1, Math.ceil(rows / perPage)) };
}
