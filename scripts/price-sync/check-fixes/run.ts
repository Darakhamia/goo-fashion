/**
 * The price check's fixes after review (G2-76), against a database in memory
 * and store pages in memory — no network, no keys:
 *
 *   npx tsx --tsconfig scripts/price-sync/check-fixes/tsconfig.json scripts/price-sync/check-fixes/run.ts
 *
 * 1. The product's own price set by hand in the editor, with no store's price
 *    changed, is journalled, and the check then holds store changes instead
 *    of recomputing the price.
 * 2. Another store's change keeps the own page's struck-through price in
 *    price_max; a Shopify own page states its sale and decides it.
 * 3. A journal write that fails applies nothing; a product write that does
 *    not go through leaves no journal rows behind.
 *
 * Prints every check; exits 1 when one fails.
 */
import { runPriceSync, type PriceSyncSummary } from "@/lib/server/price-sync/run";
import { manualPriceRows, PRODUCT_PRICE_URL } from "@/lib/server/price-sync/journal";
import { failWrites, hooks, resetDb, stamp, tables } from "./fakes/supabase";
import { pages } from "./fakes/fetch";

let failed = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  if (!ok) failed++;
}

const ldPage = (price: number, currency = "USD") =>
  `<html><head><script type="application/ld+json">${JSON.stringify({
    "@type": "Product",
    name: "x",
    offers: { "@type": "Offer", price, priceCurrency: currency, availability: "https://schema.org/InStock" },
  })}</script></head><body></body></html>`;

type Product = Record<string, unknown> & { id: string };
function product(p: Partial<Product> & { id: string }): Product {
  const row: Product = { price_checked_at: null, price_review: null, currency: "USD", source_url: null, updated_at: stamp(), ...p };
  (tables.products ??= []).push(row);
  return row;
}
const get = (id: string) => tables.products.find((r) => r.id === id)!;
const journalOf = (id: string) => (tables.price_changes ?? []).filter((r) => r.product_id === id);

async function sync(): Promise<PriceSyncSummary> {
  // Every product is due again: the check's own 20-hour rule is not under test.
  for (const r of tables.products ?? []) r.price_checked_at = null;
  const res = await runPriceSync({ hostGapMs: 0, budgetMs: 20_000 });
  if (!res.ok) throw new Error(res.error);
  return res.summary;
}

async function main() {
  // ── 1. The product's own price set by hand ────────────────────────────────
  {
    const before = { retailers: [{ url: "https://a.test/p", price: 100, currency: "USD" }], price_min: 100, currency: "USD" };
    const own = manualPriceRows("p1", before, { ...before, price_min: 80 });
    check("1a. editor: a hand-set product price with no store change is journalled", own.length === 1 && own[0].url === PRODUCT_PRICE_URL && own[0].new_price === 80 && own[0].reason === "manual", own);
    const store = manualPriceRows("p1", before, { retailers: [{ url: "https://a.test/p", price: 90, currency: "USD" }], price_min: 90, currency: "USD" });
    check("1b. editor: a store price change is journalled per store, not as the product's", store.length === 1 && store[0].url === "https://a.test/p", store);
    check("1c. editor: an unchanged save journals nothing", manualPriceRows("p1", before, before).length === 0);

    resetDb();
    pages.clear();
    pages.set("https://a.test/p1", { body: ldPage(90) });
    pages.set("https://a.test/p2", { body: ldPage(90) });
    pages.set("https://a.test/p3", { body: ldPage(90) });
    product({ id: "pinned", retailers: [{ url: "https://a.test/p1", price: 100, currency: "USD" }], price_min: 80, price_max: 80 });
    product({ id: "free", retailers: [{ url: "https://a.test/p2", price: 100, currency: "USD" }], price_min: 100, price_max: 100 });
    product({ id: "unpinned", retailers: [{ url: "https://a.test/p3", price: 100, currency: "USD" }], price_min: 95, price_max: 100 });
    tables.price_changes = [
      { id: 900, product_id: "pinned", url: PRODUCT_PRICE_URL, old_price: 100, new_price: 80, applied: true, reason: "manual", checked_at: stamp() },
      // A store price set after the product's own: the stores decide again.
      { id: 901, product_id: "unpinned", url: PRODUCT_PRICE_URL, old_price: 100, new_price: 95, applied: true, reason: "manual", checked_at: stamp() },
      { id: 902, product_id: "unpinned", url: "https://a.test/p3", old_price: 110, new_price: 100, applied: true, reason: "manual", checked_at: stamp() },
    ];
    await sync();
    const p = get("pinned");
    const review = (p.price_review ?? []) as { reason: string; new: number }[];
    check("1d. check: the hand-set product price stays", p.price_min === 80, { price_min: p.price_min });
    check("1e. check: the store's price is not applied", (p.retailers as { price: number }[])[0].price === 100, p.retailers);
    check("1f. check: the change is held for review as manual_price", review.length === 1 && review[0].reason === "manual_price" && review[0].new === 90, review);
    check("1g. check: the hold is journalled, not applied", journalOf("pinned").some((r) => r.reason === "manual_price" && r.applied === false));
    check("1h. control: a product nobody priced by hand is updated", get("free").price_min === 90, { price_min: get("free").price_min });
    // "unpinned" had its store price set by hand last: held as a manual store price, as before G2-76.
    const u = (get("unpinned").price_review ?? []) as { reason: string }[];
    check("1i. a store price set after the product's own: the store's manual rule applies", u.length === 1 && u[0].reason === "manual_price" && get("unpinned").price_min === 95, u);
  }

  // ── 2. price_max keeps the struck-through price ───────────────────────────
  {
    resetDb();
    pages.clear();
    pages.set("https://own.test/sale", { body: ldPage(100) });
    pages.set("https://other.test/sale", { body: ldPage(110) });
    pages.set("https://own.test/plain", { body: ldPage(100) });
    pages.set("https://other.test/plain", { body: ldPage(110) });
    // On sale at 100 from 150 on its own page; the other store sells it at 120.
    product({
      id: "sale", source_url: "https://own.test/sale", price_min: 100, price_max: 150,
      retailers: [{ url: "https://own.test/sale", price: 100, currency: "USD" }, { url: "https://other.test/sale", price: 120, currency: "USD" }],
    });
    // No sale: price_max is just the dearer store.
    product({
      id: "plain", source_url: "https://own.test/plain", price_min: 100, price_max: 120,
      retailers: [{ url: "https://own.test/plain", price: 100, currency: "USD" }, { url: "https://other.test/plain", price: 120, currency: "USD" }],
    });
    // A Shopify own page: its compare-at price decides the struck-through one.
    pages.set("https://shop.test/products/x.json", {
      type: "application/json",
      body: JSON.stringify({ product: { variants: [{ price: "90.00", compare_at_price: "200.00" }] } }),
    });
    pages.set("https://shop.test/meta.json", { type: "application/json", body: JSON.stringify({ currency: "USD" }) });
    product({
      id: "shopify", source_url: "https://shop.test/products/x", price_min: 100, price_max: 150,
      retailers: [{ url: "https://shop.test/products/x", price: 100, currency: "USD" }],
    });
    pages.set("https://shop.test/products/y.json", {
      type: "application/json",
      body: JSON.stringify({ product: { variants: [{ price: "90.00", compare_at_price: null }] } }),
    });
    product({
      id: "sale-over", source_url: "https://shop.test/products/y", price_min: 100, price_max: 150,
      retailers: [{ url: "https://shop.test/products/y", price: 100, currency: "USD" }],
    });
    await sync();
    const s = get("sale");
    check("2a. another store moved: the struck-through price stays", s.price_max === 150 && s.price_min === 100, { min: s.price_min, max: s.price_max });
    const pl = get("plain");
    check("2b. no sale: price_max follows the dearer store down", pl.price_max === 110 && pl.price_min === 100, { min: pl.price_min, max: pl.price_max });
    const sh = get("shopify");
    check("2c. Shopify own page on sale: price_max is its compare-at price", sh.price_min === 90 && sh.price_max === 200, { min: sh.price_min, max: sh.price_max });
    const so = get("sale-over");
    check("2d. Shopify own page with the sale over: no struck-through price", so.price_min === 90 && so.price_max === 90, { min: so.price_min, max: so.price_max });
  }

  // ── 3. The journal is not lost ────────────────────────────────────────────
  {
    resetDb();
    pages.clear();
    pages.set("https://j.test/a", { body: ldPage(90) });
    product({ id: "j", retailers: [{ url: "https://j.test/a", price: 100, currency: "USD" }], price_min: 100, price_max: 100 });
    failWrites.price_changes = ["insert"];
    const s1 = await sync();
    const j = get("j");
    check("3a. journal write fails: the store price is not applied", (j.retailers as { price: number }[])[0].price === 100 && j.price_min === 100, j.retailers);
    check("3b. …and the product stays due", j.price_checked_at === null, { price_checked_at: j.price_checked_at });
    check("3c. …and the run says so", s1.totals.error === 1 && s1.errors.some((e) => /price journal not written/.test(e)), { totals: s1.totals, errors: s1.errors });

    delete failWrites.price_changes;
    await sync();
    check("3d. next run with the journal working: applied and journalled", get("j").price_min === 90 && journalOf("j").length === 1 && journalOf("j")[0].reason === "changed", journalOf("j"));

    // A person edits the product between the check's read and its write.
    resetDb();
    pages.set("https://j.test/b", { body: ldPage(90) });
    product({ id: "edited", retailers: [{ url: "https://j.test/b", price: 100, currency: "USD" }], price_min: 100, price_max: 100 });
    hooks.beforeUpdate = (t) => {
      if (t !== "products") return;
      hooks.beforeUpdate = undefined;
      get("edited").updated_at = stamp();
    };
    const s2 = await sync();
    check("3e. edit in between: the product is not written", get("edited").price_min === 100 && s2.totals.conflict === 1, { totals: s2.totals });
    check("3f. …and no journal row says it was", journalOf("edited").length === 0, journalOf("edited"));

    // The product write itself fails.
    resetDb();
    product({ id: "broken", retailers: [{ url: "https://j.test/b", price: 100, currency: "USD" }], price_min: 100, price_max: 100 });
    failWrites.products = ["update"];
    const s3 = await sync();
    delete failWrites.products;
    check("3g. product write fails: no journal row is left behind", journalOf("broken").length === 0 && s3.totals.error === 1, { rows: journalOf("broken"), totals: s3.totals });
  }

  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
