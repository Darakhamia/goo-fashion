/**
 * The daily price check (G2-74): every product's store pages, once a day.
 *
 * Called hourly by the Coolify Scheduled Task `price-sync`
 * (GET /api/products/cron/prices). Each run takes the products checked
 * longest ago (never-checked first), works through them store by store in
 * parallel — one request per store every `hostGapMs` — until its time budget
 * runs out, and leaves the rest for the next hour. 14 000 products over 24
 * runs fit with room to spare; the biggest store (New Rock, 2 800) needs about
 * 50 minutes of its day.
 *
 * For each store link the price on the page is read (read-price.ts) and:
 * - the same → only the check time is written;
 * - changed by up to half → written: the store's entry in `retailers`, and
 *   for the product's own page (`source_url`) the product's price too,
 *   converted to dollars the way an import does;
 * - changed by more → not written; kept in `products.price_review` for a
 *   person (dashboard "Needs attention", Products → "Price to check");
 * - in another currency (the store answers by the server's country) → skipped.
 * Every change and every hold goes into `price_changes`.
 *
 * Stores that turn the server away (GOAT, Farfetch, Ralph Lauren, Hellstars in
 * G2-36) are stopped after three refusals in a row; their products keep the
 * price from collection and are counted as blocked in the run's summary.
 */
import { supabase } from "@/lib/supabase";
import { toUsd } from "@/lib/server/fx";
import { refreshCatalogue } from "@/lib/server/refresh-catalogue";
import { PRICE_SYNC_KEY } from "@/lib/billing-cron";
import { storeNameFromUrl } from "@/lib/server/product-fields";
import { fetchStorePage } from "./fetch-page";
import { decidePrice, readPagePrice, shopifyJsonUrl, type PagePrice, type ShopifyEvidence } from "./read-price";

const SETTINGS_KEY = PRICE_SYNC_KEY;

export interface PriceSyncOptions {
  /** Stop starting new pages after this long. Default 4 minutes. */
  budgetMs?: number;
  /** Least time between two requests to one store. Default 1.2 s. */
  hostGapMs?: number;
  /** A product checked less than this long ago is not due. Default 20 h. */
  staleHours?: number;
  /** Most products read for one run. Default 4000. */
  maxProducts?: number;
}

export type LinkOutcome = "same" | "updated" | "held" | "other_currency" | "no_price" | "blocked" | "gone" | "error";

export interface StoreTally {
  links: number;
  same: number;
  updated: number;
  held: number;
  other_currency: number;
  no_price: number;
  blocked: number;
  gone: number;
  error: number;
}

export interface PriceSyncSummary {
  at: string;
  durationMs: number;
  /** Products due when the run started (capped at maxProducts). */
  due: number;
  /** Products the run got through. */
  checked: number;
  totals: StoreTally;
  stores: Record<string, StoreTally>;
  /** Up to 20 recent failures, for the admin reading the summary. */
  errors: string[];
}

export type PriceSyncResult = { ok: true; summary: PriceSyncSummary } | { ok: false; error: string };

type RetailerEntry = {
  name?: string;
  url?: string;
  price?: number;
  currency?: string;
  [k: string]: unknown;
};

export type ReviewEntry = {
  url: string;
  store: string;
  old: number;
  new: number;
  currency: string;
  change: number;
  at: string;
};

type Row = {
  id: string;
  source_url: string | null;
  retailers: RetailerEntry[] | null;
  source_currency: string | null;
  price_review: ReviewEntry[] | null;
};

const emptyTally = (): StoreTally => ({
  links: 0, same: 0, updated: 0, held: 0, other_currency: 0, no_price: 0, blocked: 0, gone: 0, error: 0,
});

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let running = false;

/** One request slot per store at a time, `gap` apart. */
function makeGate(gap: number) {
  const next = new Map<string, number>();
  return async (host: string) => {
    const now = Date.now();
    const at = Math.max(now, next.get(host) ?? 0);
    next.set(host, at + gap);
    if (at > now) await sleep(at - now);
  };
}

type LinkRead = { found: PagePrice } | { fail: "no_price" | "blocked" | "gone" | "error"; reason: string };

/**
 * The price on one store page. A Shopify product page is asked for its JSON
 * first (one small request, the store's own numbers); the page itself only
 * when that does not price it.
 */
async function readLink(
  url: string,
  gate: (host: string) => Promise<void>,
  metaCurrency: Map<string, string | undefined>,
): Promise<LinkRead> {
  const host = hostOf(url);
  let shopify: ShopifyEvidence | undefined;
  const jsonUrl = shopifyJsonUrl(url);
  if (jsonUrl) {
    if (!metaCurrency.has(host)) {
      await gate(host);
      const meta = await fetchStorePage(`${new URL(url).origin}/meta.json`, "json");
      let currency: string | undefined;
      try {
        currency = meta.ok ? String(JSON.parse(meta.body).currency || "") || undefined : undefined;
      } catch {
        /* not Shopify after all */
      }
      metaCurrency.set(host, currency);
    }
    await gate(host);
    const json = await fetchStorePage(jsonUrl, "json");
    if (!json.ok && (json.kind === "blocked" || json.kind === "gone")) return { fail: json.kind, reason: json.reason };
    if (json.ok) {
      try {
        const product = JSON.parse(json.body)?.product;
        if (product) shopify = { product, currency: metaCurrency.get(host) };
      } catch {
        /* a bot wall answered in HTML: the page below says so */
      }
    }
    if (shopify?.currency) {
      const found = readPagePrice("", url, shopify);
      if (found) return { found };
    }
  }
  await gate(host);
  const page = await fetchStorePage(url, "html");
  if (!page.ok) return { fail: page.kind, reason: page.reason };
  const found = readPagePrice(page.body, url, shopify);
  return found ? { found } : { fail: "no_price", reason: "the page states no price" };
}

/** The product's own price columns from its own page's price, as an import writes them. */
async function productPriceColumns(found: PagePrice): Promise<Record<string, unknown> | null> {
  const cur = found.currency;
  if (cur === "USD") {
    const max = found.priceOriginal > found.price ? found.priceOriginal : found.price;
    return { price_min: found.price, price_max: max, currency: "USD", price_min_usd: found.price, price_max_usd: max };
  }
  const conv = await toUsd(found.price, cur);
  // No rate: the store's entry is still updated; the product's dollar price
  // is left rather than relabelled.
  if (!conv) return null;
  const max = found.priceOriginal > found.price ? Math.round((found.priceOriginal / conv.rate) * 100) / 100 : conv.usd;
  return {
    price_min: conv.usd,
    price_max: max,
    currency: "USD",
    price_min_usd: conv.usd,
    price_max_usd: max,
    source_price: found.price,
    source_currency: cur,
    fx_rate: conv.rate,
    fx_date: conv.asOf,
  };
}

async function readDue(cutoff: string, max: number): Promise<{ rows: Row[] } | { error: string }> {
  const rows: Row[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await supabase!
      .from("products")
      .select("id, source_url, retailers, source_currency, price_review")
      .or(`price_checked_at.is.null,price_checked_at.lt.${cutoff}`)
      .order("price_checked_at", { ascending: true, nullsFirst: true })
      .order("id", { ascending: true })
      .range(from, Math.min(from + 999, max - 1));
    if (error) {
      return {
        error: /price_checked_at|price_review/.test(error.message)
          ? "migration 045_price_sync.sql is not applied"
          : error.message,
      };
    }
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) break;
  }
  return { rows };
}

export async function runPriceSync(opts: PriceSyncOptions = {}): Promise<PriceSyncResult> {
  if (!supabase) return { ok: false, error: "Supabase is not configured" };
  if (running) return { ok: false, error: "a price check is already running" };
  running = true;
  try {
    return await run(opts);
  } finally {
    running = false;
  }
}

async function run(opts: PriceSyncOptions): Promise<PriceSyncResult> {
  const started = Date.now();
  const budgetMs = opts.budgetMs ?? 240_000;
  const deadline = started + budgetMs;
  const gate = makeGate(opts.hostGapMs ?? 1200);
  const cutoff = new Date(started - (opts.staleHours ?? 20) * 3_600_000).toISOString();

  const due = await readDue(cutoff, opts.maxProducts ?? 4000);
  if ("error" in due) return { ok: false, error: due.error };

  // One queue per store, by the product's first link: a product is checked
  // whole, its other stores (47 products have more than one) through the
  // same per-store gate.
  const queues = new Map<string, Row[]>();
  for (const row of due.rows) {
    const first = (row.retailers ?? []).find((r) => r?.url)?.url ?? row.source_url ?? "";
    const host = hostOf(first) || "(none)";
    queues.set(host, [...(queues.get(host) ?? []), row]);
  }

  const stores: Record<string, StoreTally> = {};
  const totals = emptyTally();
  const errors: string[] = [];
  const blockedRun = new Map<string, number>();
  const metaCurrency = new Map<string, string | undefined>();
  const journal: Record<string, unknown>[] = [];
  const touchedOnly: string[] = [];
  let checked = 0;
  let wroteProducts = false;
  const now = new Date(started).toISOString();

  const tally = (host: string, outcome: LinkOutcome) => {
    const t = (stores[host] ??= emptyTally());
    t.links++;
    t[outcome]++;
    totals.links++;
    totals[outcome]++;
  };

  async function checkProduct(row: Row) {
    const retailers = Array.isArray(row.retailers) ? row.retailers.map((r) => ({ ...r })) : [];
    let productColumns: Record<string, unknown> | null = null;
    let retailersChanged = false;
    const review = new Map<string, ReviewEntry>((row.price_review ?? []).filter((e) => e?.url).map((e) => [e.url, e]));
    const reviewBefore = JSON.stringify([...review.values()]);
    const ownPage = (url: string) =>
      (!!row.source_url && url === row.source_url) || retailers.length === 1;

    for (const entry of retailers) {
      const url = typeof entry.url === "string" ? entry.url : "";
      const host = hostOf(url);
      if (!host) continue;
      if ((blockedRun.get(host) ?? 0) >= 3) {
        tally(host, "blocked");
        continue;
      }
      const read = await readLink(url, gate, metaCurrency);
      if ("fail" in read) {
        blockedRun.set(host, read.fail === "blocked" ? (blockedRun.get(host) ?? 0) + 1 : 0);
        tally(host, read.fail);
        if (read.fail !== "gone" && errors.length < 20) errors.push(`${host}: ${read.reason}`);
        continue;
      }
      blockedRun.set(host, 0);
      const stored = { price: Number(entry.price) || 0, currency: String(entry.currency || "") };
      const decision = decidePrice(stored, read.found);
      const store = String(entry.name || storeNameFromUrl(url) || host);
      if (decision.kind === "other_currency") {
        tally(host, "other_currency");
        continue;
      }
      if (decision.kind === "same") {
        review.delete(url);
        tally(host, "same");
        // The store's own page agrees with its entry, but an earlier failed
        // conversion may have left the product's price behind: nothing to do
        // here, the import owns that.
        continue;
      }
      if (decision.kind === "hold") {
        const prev = review.get(url);
        if (!prev || prev.new !== read.found.price) {
          journal.push({
            product_id: row.id, url, store, old_price: stored.price, new_price: read.found.price,
            currency: read.found.currency, applied: false, reason: "big_change",
          });
        }
        review.set(url, {
          url, store, old: stored.price, new: read.found.price, currency: read.found.currency,
          change: Math.round(decision.change * 1000) / 1000, at: now,
        });
        tally(host, "held");
        continue;
      }
      // update
      entry.price = read.found.price;
      entry.currency = read.found.currency;
      retailersChanged = true;
      review.delete(url);
      journal.push({
        product_id: row.id, url, store, old_price: stored.price, new_price: read.found.price,
        currency: read.found.currency, applied: true, reason: "changed",
      });
      if (ownPage(url)) productColumns = await productPriceColumns(read.found);
      tally(host, "updated");
    }

    checked++;
    const reviewAfter = [...review.values()];
    const reviewChanged = JSON.stringify(reviewAfter) !== reviewBefore;
    if (!retailersChanged && !reviewChanged) {
      touchedOnly.push(row.id);
      return;
    }
    const update: Record<string, unknown> = {
      price_checked_at: now,
      price_review: reviewAfter.length ? reviewAfter : null,
      ...(retailersChanged ? { retailers } : {}),
      ...(productColumns ?? {}),
    };
    const { error } = await supabase!.from("products").update(update).eq("id", row.id);
    if (error) {
      if (errors.length < 20) errors.push(`${row.id}: ${error.message}`);
      return;
    }
    if (retailersChanged) wroteProducts = true;
  }

  await Promise.all(
    [...queues.values()].map(async (rows) => {
      for (const row of rows) {
        if (Date.now() >= deadline) return;
        await checkProduct(row);
      }
    }),
  );

  // The unchanged ones: only the time, in batches.
  for (let i = 0; i < touchedOnly.length; i += 200) {
    const ids = touchedOnly.slice(i, i + 200);
    const { error } = await supabase!.from("products").update({ price_checked_at: now }).in("id", ids);
    if (error && errors.length < 20) errors.push(`price_checked_at: ${error.message}`);
  }
  for (let i = 0; i < journal.length; i += 500) {
    const { error } = await supabase!.from("price_changes").insert(journal.slice(i, i + 500));
    if (error && errors.length < 20) errors.push(`price_changes: ${error.message}`);
  }
  if (wroteProducts) refreshCatalogue();

  const summary: PriceSyncSummary = {
    at: now,
    durationMs: Date.now() - started,
    due: due.rows.length,
    checked,
    totals,
    stores,
    errors,
  };
  await supabase!
    .from("settings")
    .upsert({ key: SETTINGS_KEY, value: JSON.stringify(summary), updated_at: new Date().toISOString() }, { onConflict: "key" });
  return { ok: true, summary };
}

/** The last run's summary from settings, or null. */
export async function lastPriceSync(): Promise<PriceSyncSummary | null> {
  if (!supabase) return null;
  const { data } = await supabase.from("settings").select("value").eq("key", SETTINGS_KEY).maybeSingle();
  try {
    return data?.value ? (JSON.parse(String(data.value)) as PriceSyncSummary) : null;
  } catch {
    return null;
  }
}
