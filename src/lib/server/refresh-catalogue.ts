import { revalidatePath } from "next/cache";
import { invalidateCatalogue } from "@/lib/data/db";

/** The storefront pages that draw products from the cached catalogue. */
const CATALOGUE_PAGES = ["/", "/browse", "/builder"];

/**
 * Makes a studio change to products or categories show on the site at once,
 * as a product save does: drops the catalogue the server keeps in memory for a
 * minute and asks Next to redraw the pages that show it. Call it after any
 * write that changes what the catalogue shows.
 *
 * Outside a request (a background job) revalidatePath throws; the pages then
 * refresh on their own, and the dropped catalogue is still read afresh.
 */
export function refreshCatalogue(): void {
  invalidateCatalogue();
  for (const path of CATALOGUE_PAGES) {
    try {
      revalidatePath(path);
    } catch {
      /* best-effort */
    }
  }
}
