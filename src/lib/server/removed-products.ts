/**
 * Where the address of a removed product leads (G2-72).
 *
 * Deleting a product erased its row, and /product/<id> answered 404 forever:
 * Search Console counted 1 162 such addresses. Now a deleted or merged product
 * is remembered in `removed_products` (migration 044), and its address answers
 *
 *   301 → the product it was merged into, if that one is still there;
 *   301 → its brand page, if the brand still has products;
 *   301 → its category page, if the category still has products;
 *   410 "gone for good" when nothing is left to show.
 *
 * `src/proxy.ts` asks `removedProductAnswer` on every /product/<id> request.
 * The answer comes from a map held in memory and refreshed in the background
 * every few minutes with one database call, so a live product page costs a map
 * lookup and nothing more. Without the migration, or with the database down,
 * the map is empty and the page answers 404 as before.
 *
 * No React or Next cache imports here: the proxy imports this module.
 */
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { brandPath } from "@/lib/landing-paths";
import { isMissingTableLoose } from "@/lib/server/db-errors";

/** Where a removed product's address leads; `null` is 410. */
export type RemovedAnswer = { location: string } | null;

type RedirectRow = {
  id: string;
  product_id: string | null;
  brand: string | null;
  category_path: string | null;
};

/** How long one read of the table serves. A delete shows up within this. */
const FRESH_MS = 5 * 60_000;
/** After a failed read, when to try again. */
const RETRY_MS = 60_000;
/** How long the first request after a start waits for the first read. */
const FIRST_WAIT_MS = 1_500;

let answers: Map<string, RemovedAnswer> | null = null;
let readAt = 0;
let reading: Promise<void> | null = null;
let warned = false;

/** The address a row leads to, in the order the migration describes. */
export function answerFor(row: RedirectRow): RemovedAnswer {
  if (row.product_id) return { location: `/product/${encodeURIComponent(row.product_id)}` };
  const brand = row.brand?.trim();
  if (brand && brandPath(brand) !== "/brands/") return { location: brandPath(brand) };
  if (row.category_path?.startsWith("/c/")) return { location: row.category_path };
  return null;
}

async function read(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    answers = new Map();
    readAt = Date.now();
    return;
  }
  const { data, error } = await supabase.rpc("goo_removed_product_redirects");
  if (error) {
    if (!warned) {
      warned = true;
      console.warn(
        isMissingTableLoose(error) || error.code === "PGRST202"
          ? "[removed-products] goo_removed_product_redirects() is not in the database — removed products answer 404. Migration 044 adds it."
          : `[removed-products] could not read: ${error.message}`,
      );
    }
    // Keep the last good map; ask again soon.
    answers ??= new Map();
    readAt = Date.now() - FRESH_MS + RETRY_MS;
    return;
  }
  const next = new Map<string, RemovedAnswer>();
  // One jsonb array (migration 044): a set of rows would stop at PostgREST's
  // 1 000-row cap.
  for (const row of (Array.isArray(data) ? data : []) as RedirectRow[]) {
    if (row?.id) next.set(row.id, answerFor(row));
  }
  answers = next;
  readAt = Date.now();
}

function refresh(): Promise<void> {
  reading ??= read()
    .catch((e) => {
      console.warn("[removed-products] could not read:", e instanceof Error ? e.message : e);
      answers ??= new Map();
      readAt = Date.now() - FRESH_MS + RETRY_MS;
    })
    .finally(() => {
      reading = null;
    });
  return reading;
}

/**
 * The answer for /product/<id>: `undefined` when the product is not a removed
 * one (the page renders, or answers 404 as it always did), else a redirect or
 * `null` for 410.
 */
export async function removedProductAnswer(id: string): Promise<RemovedAnswer | undefined> {
  if (!answers) {
    // The first request after a start waits a little for the first read; a
    // slow database must not hold up the product page itself.
    await Promise.race([refresh(), new Promise((r) => setTimeout(r, FIRST_WAIT_MS))]);
  } else if (Date.now() - readAt > FRESH_MS) {
    void refresh();
  }
  return answers?.get(id);
}

/** The facts the product API remembers when it deletes a product. */
export interface RemovedProductRecord {
  id: string;
  name: string | null;
  brand: string | null;
  category: string | null;
  subcategory: string | null;
  categoryPath: string | null;
  mergedInto?: string | null;
  reason?: "deleted" | "merged";
}

/**
 * Remembers a removed product. A database without migration 044 only gets a
 * warning: the delete itself has already happened and stands.
 */
export async function rememberRemovedProduct(rec: RemovedProductRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from("removed_products").upsert(
    {
      id: rec.id,
      name: rec.name,
      brand: rec.brand,
      category: rec.category,
      subcategory: rec.subcategory,
      category_path: rec.categoryPath,
      merged_into: rec.mergedInto ?? null,
      reason: rec.reason ?? "deleted",
    },
    { onConflict: "id" },
  );
  if (error) {
    console.warn(
      isMissingTableLoose(error)
        ? "[removed-products] removed_products is not in the database — this product's address will answer 404. Migration 044 adds it."
        : `[removed-products] could not remember ${rec.id}: ${error.message}`,
    );
  }
}
