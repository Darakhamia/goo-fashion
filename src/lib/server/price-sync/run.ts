/**
 * The daily price check (G2-74): every product's store pages, once a day.
 *
 * Called hourly by the Coolify Scheduled Task `price-sync`
 * (GET /api/products/cron/prices). Each run takes the products checked
 * longest ago (never-checked first) and works through them for its time
 * budget, leaving the rest for the next hour.
 *
 * Gentle on the site and on the stores:
 * - at most HOST_SLOTS stores are worked on at once, taken in turn so a big
 *   store does not starve the small ones;
 * - every request to one store, from whichever product, goes through that
 *   store's lock: one at a time, `hostGapMs` apart;
 * - a page is read as a capped stream and its price taken from the data it
 *   states (read-price.ts), a few milliseconds of the server's thread.
 *
 * For each store link:
 * - the same price → only the check time is written;
 * - a change of up to half → the store's entry in `retailers` is updated, the
 *   product's price is the cheapest offer again, in dollars, as an import
 *   counts it (`keepOtherStores`), and the own page's `source_price` and rate;
 * - anything else that moved (see `decidePrice`) → held in
 *   `products.price_review` for a person, not applied; a hold a person
 *   cleared is not brought back for the same price;
 * - another currency (the store answers by the server's country) → skipped.
 * Every change and every hold goes into `price_changes` first, and nothing is
 * applied when that write fails (the drift cap and the manual-price rule read
 * it back); so do a person's own price edits in the editor (reason `manual`),
 * which the check then never overwrites — a store's price, or the product's
 * own price set by hand, which holds every store's change for review.
 *
 * Writes never overwrite a newer edit: the product is read again just before
 * the write, the change is applied only to entries still at the price that
 * was compared, and the update is conditional on `updated_at` not having moved.
 *
 * Stores that turn the server away (GOAT, SSENSE, Farfetch, Ralph Lauren,
 * Hellstars) are stopped after three refusals in a row; their products keep
 * the price from collection and count as blocked in the run's summary.
 */
import { supabase } from "@/lib/supabase";
import { toUsd } from "@/lib/server/fx";
import { refreshCatalogue } from "@/lib/server/refresh-catalogue";
import { storeNameFromUrl } from "@/lib/server/product-fields";
import { PRICE_SYNC_KEY } from "@/lib/billing-cron";
import { fetchStorePage } from "./fetch-page";
import { PRODUCT_PRICE_URL } from "./journal";
import {
  decidePrice,
  readHtmlPrice,
  readShopifyPrice,
  shopifyJsonUrl,
  type HoldReason,
  type PagePrice,
  type PageRead,
} from "./read-price";

/** Stores worked on at the same time. */
export const HOST_SLOTS = 4;

export interface PriceSyncOptions {
  /** Stop starting new products after this long. Default 4 minutes. */
  budgetMs?: number;
  /** Least time between two requests to one store. Default 1.2 s. */
  hostGapMs?: number;
  /** A product checked less than this long ago is not due. Default 20 h. */
  staleHours?: number;
  /** Most products read for one run. Default 4000. */
  maxProducts?: number;
}

export type LinkOutcome =
  | "same"
  | "updated"
  | "held"
  | "dismissed"
  | "other_currency"
  | "sold_out"
  | "no_price"
  | "blocked"
  | "gone"
  | "error"
  | "conflict";

export type StoreTally = Record<LinkOutcome, number> & { links: number };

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
  change: number | null;
  reason: HoldReason;
  at: string;
};

type DueRow = {
  id: string;
  retailers: RetailerEntry[] | null;
  price_review: ReviewEntry[] | null;
};

type FreshRow = {
  id: string;
  source_url: string | null;
  retailers: RetailerEntry[] | null;
  price_review: ReviewEntry[] | null;
  price_max: number | null;
  currency: string | null;
  updated_at: string | null;
};

type HistoryRow = {
  url: string;
  old_price: number | null;
  new_price: number | null;
  applied: boolean;
  reason: string;
};

const OUTCOMES: LinkOutcome[] = [
  "same", "updated", "held", "dismissed", "other_currency", "sold_out", "no_price", "blocked", "gone", "error", "conflict",
];
const emptyTally = (): StoreTally =>
  Object.fromEntries([["links", 0], ...OUTCOMES.map((k) => [k, 0])]) as StoreTally;

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
};

const round2 = (n: number) => Math.round(n * 100) / 100;

let running = false;

/**
 * One request at a time per store, `gap` apart, whoever asks: the store's own
 * queue and another product's second link to the same store wait in one line.
 */
function makeHostLock(gap: number) {
  const tail = new Map<string, Promise<void>>();
  return async function withHost<T>(host: string, fn: () => Promise<T>): Promise<T> {
    const prev = tail.get(host) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((r) => (release = r));
    tail.set(host, prev.then(() => mine));
    await prev;
    try {
      return await fn();
    } finally {
      setTimeout(release, gap);
    }
  };
}

type LinkRead = { read: PageRead & object } | { fail: "no_price" | "blocked" | "gone" | "error"; reason: string };

/**
 * The price on one store page. A Shopify product page is asked for its JSON
 * first (one small request, the store's own numbers and stock); the page
 * itself only when that does not answer.
 */
async function readLink(
  url: string,
  withHost: ReturnType<typeof makeHostLock>,
  shopCurrency: Map<string, string | undefined>,
): Promise<LinkRead> {
  const host = hostOf(url);
  const jsonUrl = shopifyJsonUrl(url);
  if (jsonUrl) {
    const json = await withHost(host, () => fetchStorePage(jsonUrl, "json"));
    if (!json.ok && (json.kind === "blocked" || json.kind === "gone")) return { fail: json.kind, reason: json.reason };
    let product: unknown;
    if (json.ok) {
      try {
        product = JSON.parse(json.body)?.product;
      } catch {
        /* a bot wall answered in HTML: the page below says so */
      }
    }
    if (product) {
      // The shop's base currency, once per store and run (read-price.ts says why
      // not the variants' own `price_currency`).
      if (!shopCurrency.has(host)) {
        const meta = await withHost(host, () => fetchStorePage(`${new URL(url).origin}/meta.json`, "json"));
        let currency: string | undefined;
        try {
          currency = meta.ok ? String(JSON.parse(meta.body).currency || "") || undefined : undefined;
        } catch {
          /* not answered */
        }
        shopCurrency.set(host, currency);
      }
      const read = readShopifyPrice(product, shopCurrency.get(host));
      if (read) return { read };
    }
  }
  const page = await withHost(host, () => fetchStorePage(url, "html"));
  if (!page.ok) return { fail: page.kind, reason: page.reason };
  const read = readHtmlPrice(page.body);
  return read ? { read } : { fail: "no_price", reason: "the page states no price" };
}

/** Per store link: the price at collection or the one a person last set, and whether a person ever did. */
function historyOf(rows: HistoryRow[], url: string): { base?: number; manual: boolean; held: Set<number> } {
  const mine = rows.filter((r) => r.url === url);
  const manual = mine.filter((r) => r.reason === "manual");
  const lastManual = manual[manual.length - 1];
  const base = lastManual ? Number(lastManual.new_price) : mine.length ? Number(mine[0].old_price) : undefined;
  const held = new Set(mine.filter((r) => !r.applied).map((r) => Number(r.new_price)));
  return { base: base && base > 0 ? base : undefined, manual: manual.length > 0, held };
}

async function readDue(cutoff: string, max: number): Promise<{ rows: DueRow[] } | { error: string }> {
  const rows: DueRow[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await supabase!
      .from("products")
      .select("id, retailers, price_review")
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
    rows.push(...((data ?? []) as DueRow[]));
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
  const deadline = started + (opts.budgetMs ?? 240_000);
  const withHost = makeHostLock(opts.hostGapMs ?? 1200);
  const cutoff = new Date(started - (opts.staleHours ?? 20) * 3_600_000).toISOString();

  const due = await readDue(cutoff, opts.maxProducts ?? 4000);
  if ("error" in due) return { ok: false, error: due.error };

  // One queue per store, by the product's first link.
  const queues = new Map<string, DueRow[]>();
  for (const row of due.rows) {
    const first = (row.retailers ?? []).find((r) => r?.url)?.url ?? "";
    const host = hostOf(first) || "(none)";
    queues.set(host, [...(queues.get(host) ?? []), row]);
  }

  const stores: Record<string, StoreTally> = {};
  const totals = emptyTally();
  const errors: string[] = [];
  const note = (msg: string) => {
    if (errors.length < 20) errors.push(msg);
  };
  const blockedRun = new Map<string, number>();
  const shopCurrency = new Map<string, string | undefined>();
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

  type Change = { url: string; host: string; stored: number; found: PagePrice };
  type Hold = { url: string; host: string; entry: ReviewEntry; journal: boolean };

  async function checkProduct(row: DueRow) {
    const entries = (Array.isArray(row.retailers) ? row.retailers : []).filter((r) => typeof r?.url === "string" && r.url);
    const reads: { entry: RetailerEntry; url: string; host: string; found: PagePrice }[] = [];
    const same = new Set<string>();

    for (const entry of entries) {
      const url = entry.url as string;
      const host = hostOf(url);
      if (!host) continue;
      if ((blockedRun.get(host) ?? 0) >= 3) {
        tally(host, "blocked");
        continue;
      }
      const r = await readLink(url, withHost, shopCurrency);
      if ("fail" in r) {
        blockedRun.set(host, r.fail === "blocked" ? (blockedRun.get(host) ?? 0) + 1 : 0);
        tally(host, r.fail);
        if (r.fail !== "gone") note(`${host}: ${r.reason}`);
        continue;
      }
      blockedRun.set(host, 0);
      if ("soldOut" in r.read) {
        tally(host, "sold_out");
        continue;
      }
      reads.push({ entry, url, host, found: r.read.price });
    }

    // The quick answer first: most links are the same price, and need no history.
    const moved = reads.filter((x) => {
      const d = decidePrice({ price: Number(x.entry.price) || 0, currency: String(x.entry.currency || "") }, x.found);
      if (d.kind === "same") {
        same.add(x.url);
        tally(x.host, "same");
        return false;
      }
      if (d.kind === "other_currency") {
        tally(x.host, "other_currency");
        return false;
      }
      return true;
    });

    checked++;
    const reviewNow = Array.isArray(row.price_review) ? row.price_review : [];
    const reviewTouched = reviewNow.some((e) => same.has(e.url));
    if (!moved.length && !reviewTouched) {
      touchedOnly.push(row.id);
      return;
    }

    let history: HistoryRow[] = [];
    if (moved.length) {
      const { data, error } = await supabase!
        .from("price_changes")
        .select("url, old_price, new_price, applied, reason")
        .eq("product_id", row.id)
        .order("checked_at", { ascending: true });
      if (error) {
        note(`price_changes: ${error.message}`);
        return;
      }
      history = (data ?? []) as HistoryRow[];
    }

    // A person set the product's own price by hand, after any store price
    // they set (G2-76): the stores' prices no longer decide it, so every
    // change is held for them.
    const lastManual = [...history].reverse().find((r) => r.reason === "manual");
    const productPinned = lastManual?.url === PRODUCT_PRICE_URL;

    const changes: Change[] = [];
    const holds: Hold[] = [];
    for (const x of moved) {
      const stored = { price: Number(x.entry.price) || 0, currency: String(x.entry.currency || "") };
      const h = historyOf(history, x.url);
      if (productPinned) h.manual = true;
      const d = decidePrice(stored, x.found, h);
      if (d.kind === "update") {
        changes.push({ url: x.url, host: x.host, stored: stored.price, found: x.found });
        continue;
      }
      if (d.kind !== "hold") continue;
      const inReview = reviewNow.find((e) => e.url === x.url);
      // A person cleared this very hold: it is not brought back for the same price.
      if (!inReview && h.held.has(x.found.price)) {
        tally(x.host, "dismissed");
        continue;
      }
      const store = String(x.entry.name || storeNameFromUrl(x.url) || x.host);
      holds.push({
        url: x.url,
        host: x.host,
        journal: !inReview || inReview.new !== x.found.price,
        entry: {
          url: x.url,
          store,
          old: stored.price,
          new: x.found.price,
          currency: x.found.currency,
          change: d.change === null ? null : Math.round(d.change * 1000) / 1000,
          reason: d.reason,
          at: now,
        },
      });
    }

    await writeProduct(row.id, same, changes, holds);
  }

  /** Applies one product's findings onto its row as it is now, unless someone edited it meanwhile. */
  async function writeProduct(id: string, same: Set<string>, changes: Change[], holds: Hold[]) {
    const { data, error } = await supabase!
      .from("products")
      .select("id, source_url, retailers, price_review, price_max, currency, updated_at")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) {
      if (error) note(`${id}: ${error.message}`);
      return;
    }
    const fresh = data as FreshRow;
    const retailers = (Array.isArray(fresh.retailers) ? fresh.retailers : []).map((r) => ({ ...r }));

    const applied: Change[] = [];
    for (const c of changes) {
      const entry = retailers.find((r) => r.url === c.url);
      // Someone changed this store's price since the run read it: theirs stands.
      if (!entry || (Number(entry.price) || 0) !== c.stored) {
        tally(c.host, "conflict");
        continue;
      }
      entry.price = c.found.price;
      entry.currency = c.found.currency;
      applied.push(c);
    }

    const done = new Set([...same, ...applied.map((c) => c.url)]);
    const review = new Map<string, ReviewEntry>(
      (Array.isArray(fresh.price_review) ? fresh.price_review : []).filter((e) => e?.url && !done.has(e.url)).map((e) => [e.url, e]),
    );
    for (const h of holds) review.set(h.url, h.entry);
    const reviewList = [...review.values()];

    const update: Record<string, unknown> = {
      price_checked_at: now,
      price_review: reviewList.length ? reviewList : null,
    };
    if (applied.length) {
      update.retailers = retailers;
      Object.assign(update, await productPrice(fresh, retailers, applied));
    }

    // The journal first: the drift cap, the manual-price rule and "a person
    // cleared this hold" read it back, so a change it does not record is not
    // applied. The product stays due and the next run tries again.
    const journal = [
      ...applied.map((c) => ({
        product_id: id, url: c.url, store: storeNameFromUrl(c.url) || c.host, old_price: c.stored,
        new_price: c.found.price, currency: c.found.currency, applied: true, reason: "changed",
      })),
      ...holds.filter((h) => h.journal).map((h) => ({
        product_id: id, url: h.url, store: h.entry.store, old_price: h.entry.old,
        new_price: h.entry.new, currency: h.entry.currency, applied: false, reason: h.entry.reason,
      })),
    ];
    let journalIds: unknown[] = [];
    if (journal.length) {
      const { data: jRows, error: jError } = await supabase!.from("price_changes").insert(journal).select("id");
      if (jError) {
        note(`${id}: price journal not written, nothing applied: ${jError.message}`);
        for (const c of applied) tally(c.host, "error");
        for (const h of holds) tally(h.host, "error");
        return;
      }
      journalIds = ((jRows ?? []) as { id: unknown }[]).map((r) => r.id);
    }

    let q = supabase!.from("products").update(update).eq("id", id);
    q = fresh.updated_at ? q.eq("updated_at", fresh.updated_at) : q.is("updated_at", null);
    const { data: wrote, error: writeError } = await q.select("id");
    if (writeError || !wrote?.length) {
      // Not written — an error, or an edit between the read and the write: the
      // journal must not say otherwise, and the product stays due, so the next
      // run checks it against the row as it is then.
      if (journalIds.length) {
        const { error: undoError } = await supabase!.from("price_changes").delete().in("id", journalIds);
        if (undoError) note(`${id}: price journal rows ${journalIds.join(",")} left for a write that failed: ${undoError.message}`);
      }
      if (writeError) {
        note(`${id}: ${writeError.message}`);
        for (const c of applied) tally(c.host, "error");
        for (const h of holds) tally(h.host, "error");
        return;
      }
      for (const c of applied) tally(c.host, "conflict");
      for (const h of holds) tally(h.host, "conflict");
      return;
    }
    for (const c of applied) tally(c.host, "updated");
    for (const h of holds) tally(h.host, "held");
    if (applied.length) wroteProducts = true;
  }

  /**
   * The product's price columns after its stores changed: the cheapest offer
   * in dollars and the dearest (or the own page's struck-through price), as
   * an import counts them; and for the product's own page, the store's price
   * and the rate it was converted at. An offer with no dollar rate leaves the
   * product's price as it was.
   */
  async function productPrice(fresh: FreshRow, retailers: RetailerEntry[], applied: Change[]) {
    const dollars = (list: RetailerEntry[]) =>
      Promise.all(
        list.filter((r) => (Number(r.price) || 0) > 0).map((r) => toUsd(Number(r.price), String(r.currency || "USD"))),
      );
    const usd = await dollars(retailers);
    const cols: Record<string, unknown> = {};
    if (usd.length && usd.every((c) => c)) {
      const amounts = usd.map((c) => c!.usd);
      const own = applied.find((c) => fresh.source_url && c.url === fresh.source_url);
      let ownWas = 0;
      if (own && own.found.source === "shopify-json") {
        // The own page was read with its sale stated (Shopify's compare-at):
        // the struck-through price is what it says now, or none.
        if (own.found.priceOriginal > 0) {
          const c = await toUsd(own.found.priceOriginal, own.found.currency);
          ownWas = c ? round2(c.usd) : 0;
        }
      } else {
        // Another store moved, or the own page states no sale either way: the
        // struck-through price stays (G2-76). It is the part of price_max above
        // every store's price as they were before this run.
        const before = await dollars(Array.isArray(fresh.retailers) ? fresh.retailers : []);
        const kept = Number(fresh.price_max) || 0;
        if (
          kept > 0 &&
          (fresh.currency ?? "USD") === "USD" &&
          before.length &&
          before.every((c) => c) &&
          kept > Math.max(...before.map((c) => c!.usd)) + 0.01
        ) {
          ownWas = kept;
        }
      }
      const min = Math.min(...amounts);
      const max = Math.max(...amounts, ownWas);
      Object.assign(cols, { price_min: min, price_max: max, currency: "USD", price_min_usd: min, price_max_usd: max });
    }
    const own = applied.find((c) => fresh.source_url && c.url === fresh.source_url);
    if (own && own.found.currency !== "USD") {
      const c = await toUsd(own.found.price, own.found.currency);
      if (c) {
        Object.assign(cols, {
          source_price: own.found.price,
          source_currency: own.found.currency,
          fx_rate: c.rate,
          fx_date: c.asOf,
        });
      }
    }
    return cols;
  }

  // HOST_SLOTS workers, each taking the next store nobody is working on, one
  // product at a time, in turn — so every store moves on every run.
  const hosts = [...queues.keys()];
  const busy = new Set<string>();
  let turn = 0;
  const nextHost = (): string | null => {
    for (let i = 0; i < hosts.length; i++) {
      const h = hosts[(turn + i) % hosts.length];
      if (!busy.has(h) && (queues.get(h)?.length ?? 0) > 0) {
        turn = (turn + i + 1) % hosts.length;
        return h;
      }
    }
    return null;
  };
  await Promise.all(
    Array.from({ length: HOST_SLOTS }, async () => {
      while (Date.now() < deadline) {
        const host = nextHost();
        if (!host) {
          if (![...queues.values()].some((q) => q.length)) return;
          await new Promise((r) => setTimeout(r, 200));
          continue;
        }
        busy.add(host);
        try {
          const row = queues.get(host)!.shift()!;
          try {
            await checkProduct(row);
          } catch (err) {
            note(`${row.id}: ${err instanceof Error ? err.message : "check failed"}`);
          }
        } finally {
          busy.delete(host);
        }
      }
    }),
  );

  // The unchanged ones: only the time, in batches. `price_checked_at` does not
  // move `updated_at` (migration 045), so this is no edit to anyone.
  for (let i = 0; i < touchedOnly.length; i += 200) {
    const { error } = await supabase!.from("products").update({ price_checked_at: now }).in("id", touchedOnly.slice(i, i + 200));
    if (error) note(`price_checked_at: ${error.message}`);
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
    .upsert({ key: PRICE_SYNC_KEY, value: JSON.stringify(summary), updated_at: new Date().toISOString() }, { onConflict: "key" });
  return { ok: true, summary };
}

/** The last run's summary from settings, or null. */
export async function lastPriceSync(): Promise<PriceSyncSummary | null> {
  if (!supabase) return null;
  const { data } = await supabase.from("settings").select("value").eq("key", PRICE_SYNC_KEY).maybeSingle();
  try {
    return data?.value ? (JSON.parse(String(data.value)) as PriceSyncSummary) : null;
  } catch {
    return null;
  }
}
